import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { getRiderProfile } from '../api/riderApi';
import type { RiderEarningsProfile } from '../types/rider';

interface ProfileScreenProps {
  token: string;
  onBack: () => void;
}

export function ProfileScreen({ token, onBack }: ProfileScreenProps) {
  const [profile, setProfile] = useState<RiderEarningsProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getRiderProfile(token)
      .then(setProfile)
      .finally(() => setLoading(false));
  }, [token]);

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Pressable onPress={onBack} style={styles.backBtn}>
        <Text style={styles.backText}>← Back to Duty</Text>
      </Pressable>
      <Text style={styles.title}>Rider Profile & Earnings</Text>

      {loading ? (
        <ActivityIndicator style={{ marginTop: 24 }} color="#0C831F" />
      ) : profile ? (
        <>
          <View style={styles.card}>
            <Text style={styles.name}>{profile.fullName}</Text>
            <Text style={styles.sub}>
              {profile.phoneNumber} · {profile.vehicleType} ({profile.vehicleNumber ?? 'N/A'})
            </Text>
            <View style={styles.statsRow}>
              <View style={styles.statBox}>
                <Text style={styles.statLabel}>Total Earned</Text>
                <Text style={styles.statValue}>₹{(profile.totalEarnedPaise / 100).toFixed(0)}</Text>
              </View>
              <View style={styles.statBox}>
                <Text style={styles.statLabel}>Deliveries</Text>
                <Text style={styles.statValue}>{profile.completedDeliveries}</Text>
              </View>
            </View>
          </View>

          <Text style={styles.section}>Completed Payouts</Text>
          {profile.deliveries.map((d) => (
            <View key={d.assignmentId} style={styles.orderCard}>
              <View style={styles.row}>
                <Text style={styles.orderNum}>{d.orderNumber}</Text>
                <Text style={styles.amount}>+₹{(d.payoutPaise / 100).toFixed(0)}</Text>
              </View>
              <Text style={styles.meta}>
                {d.completedAt ? new Date(d.completedAt).toLocaleString() : 'Completed'}
              </Text>
            </View>
          ))}
        </>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, backgroundColor: '#f8fafc', padding: 16, paddingTop: 48 },
  backBtn: { marginBottom: 10 },
  backText: { color: '#0C831F', fontWeight: '800', fontSize: 14 },
  title: { fontSize: 22, fontWeight: '900', color: '#0f172a', marginBottom: 14 },
  card: { backgroundColor: '#ffffff', borderRadius: 14, padding: 16, borderWidth: 1, borderColor: '#e2e8f0', marginBottom: 16 },
  name: { fontSize: 18, fontWeight: '800', color: '#0f172a' },
  sub: { fontSize: 13, color: '#64748b', marginTop: 2 },
  statsRow: { flexDirection: 'row', gap: 12, marginTop: 14 },
  statBox: { flex: 1, backgroundColor: '#f0fdf4', borderRadius: 10, padding: 12 },
  statLabel: { fontSize: 12, color: '#166534', fontWeight: '600' },
  statValue: { fontSize: 20, fontWeight: '900', color: '#0C831F', marginTop: 2 },
  section: { fontSize: 15, fontWeight: '800', color: '#0f172a', marginBottom: 8 },
  orderCard: { backgroundColor: '#ffffff', borderRadius: 10, padding: 12, marginBottom: 8, borderWidth: 1, borderColor: '#e2e8f0' },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  orderNum: { fontSize: 14, fontWeight: '700', color: '#0f172a' },
  amount: { fontSize: 14, fontWeight: '800', color: '#0C831F' },
  meta: { fontSize: 12, color: '#64748b', marginTop: 4 },
});
