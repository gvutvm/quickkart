import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import * as Location from 'expo-location';
import { getActiveAssignments, updateAvailability, updateLocation } from '../api/riderApi';
import type { RiderAssignment, RiderSession } from '../types/rider';

interface HomeScreenProps {
  session: RiderSession;
  onSelectAssignment: (assignment: RiderAssignment) => void;
  onOpenProfile: () => void;
  onLogout: () => void;
}

export function HomeScreen({ session, onSelectAssignment, onOpenProfile, onLogout }: HomeScreenProps) {
  const [isOnline, setIsOnline] = useState(false);
  const [assignments, setAssignments] = useState<RiderAssignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [gpsStatus, setGpsStatus] = useState<string>('Offline');
  const [error, setError] = useState<string | null>(null);

  const loadAssignments = useCallback(async () => {
    try {
      const list = await getActiveAssignments(session.accessToken);
      setAssignments(list);
      setError(null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load assignments');
    } finally {
      setLoading(false);
    }
  }, [session.accessToken]);

  useEffect(() => {
    void loadAssignments();
    const poll = setInterval(() => {
      void loadAssignments();
    }, 5000);
    return () => clearInterval(poll);
  }, [loadAssignments]);

  // Periodic GPS location ping while online
  useEffect(() => {
    if (!isOnline) {
      setGpsStatus('Offline');
      return;
    }

    let cancelled = false;
    let timer: ReturnType<typeof setInterval> | null = null;

    const pingLocation = async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') {
          if (!cancelled) setGpsStatus('Location permission denied');
          return;
        }
        const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        await updateLocation(session.accessToken, pos.coords.latitude, pos.coords.longitude);
        if (!cancelled) {
          setGpsStatus(`GPS active (${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)})`);
        }
      } catch {
        if (!cancelled) setGpsStatus('GPS ping failed');
      }
    };

    void pingLocation();
    timer = setInterval(() => {
      void pingLocation();
    }, 10000);

    return () => {
      cancelled = true;
      if (timer) clearInterval(timer);
    };
  }, [isOnline, session.accessToken]);

  const handleToggleOnline = async (nextValue: boolean) => {
    setIsOnline(nextValue);
    try {
      await updateAvailability(session.accessToken, nextValue);
    } catch (err: unknown) {
      setIsOnline(!nextValue);
      setError(err instanceof Error ? err.message : 'Failed to update availability');
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.name}>{session.fullName}</Text>
          <Text style={styles.gps}>{gpsStatus}</Text>
        </View>
        <View style={styles.row}>
          <Switch value={isOnline} onValueChange={handleToggleOnline} />
          <Pressable onPress={onOpenProfile} style={styles.profileBtn}>
            <Text style={styles.profileText}>Earnings</Text>
          </Pressable>
          <Pressable onPress={onLogout} style={styles.logoutBtn}>
            <Text style={styles.logoutText}>Logout</Text>
          </Pressable>
        </View>
      </View>

      {error && <Text style={styles.error}>{error}</Text>}

      {loading ? (
        <ActivityIndicator style={{ marginTop: 32 }} />
      ) : !isOnline ? (
        <Text style={styles.empty}>You are offline. Toggle duty ON to view and accept deliveries.</Text>
      ) : (
        <FlatList
          data={assignments}
          keyExtractor={(item) => String(item.assignmentId)}
          ListEmptyComponent={
            <Text style={styles.empty}>No active assignments. Stay online to receive orders.</Text>
          }
          renderItem={({ item }) => (
            <Pressable style={styles.card} onPress={() => onSelectAssignment(item)}>
              <View style={styles.cardHeader}>
                <Text style={styles.orderNumber}>{item.orderNumber}</Text>
                <Text style={styles.badge}>{item.orderStatus}</Text>
              </View>
              <Text style={styles.recipient}>{item.deliveryRecipientName}</Text>
              <Text style={styles.address}>
                {item.deliveryAddressLine} ({item.deliveryPincode})
              </Text>
              <Text style={styles.payout}>Payout: ₹{(item.payoutPaise / 100).toFixed(0)}</Text>
            </Pressable>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc', padding: 16, paddingTop: 48 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  name: { fontSize: 18, fontWeight: '700', color: '#0f172a' },
  gps: { fontSize: 12, color: '#64748b', marginTop: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  logoutBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, backgroundColor: '#1e293b' },
  logoutText: { fontSize: 12, fontWeight: '700', color: '#ffffff' },
  profileBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, backgroundColor: '#0C831F' },
  profileText: { fontSize: 12, fontWeight: '700', color: '#ffffff' },
  error: { backgroundColor: '#ffe4e6', color: '#9f1239', padding: 10, borderRadius: 8, marginBottom: 12 },
  empty: { textAlign: 'center', color: '#64748b', marginTop: 40 },
  card: { backgroundColor: '#fff', borderRadius: 12, padding: 14, marginBottom: 12, borderWidth: 1, borderColor: '#e2e8f0' },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  orderNumber: { fontSize: 15, fontWeight: '700', color: '#0f172a' },
  badge: { fontSize: 11, fontWeight: '700', color: '#059669', backgroundColor: '#d1fae5', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 99 },
  recipient: { fontSize: 14, fontWeight: '600', color: '#334155', marginTop: 6 },
  address: { fontSize: 13, color: '#64748b', marginTop: 2 },
  payout: { fontSize: 13, fontWeight: '700', color: '#0f172a', marginTop: 8 },
});
