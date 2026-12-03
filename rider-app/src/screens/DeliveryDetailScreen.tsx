import React, { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import {
  acceptAssignment,
  markDelivered,
  markDeliveryFailed,
  markOutForDelivery,
  pickupOrder,
  rejectAssignment,
} from '../api/riderApi';
import type { RiderAssignment, RiderSession } from '../types/rider';

interface DeliveryDetailScreenProps {
  session: RiderSession;
  assignment: RiderAssignment;
  onBack: () => void;
  onUpdated: (updated: RiderAssignment) => void;
}

export function DeliveryDetailScreen({
  session,
  assignment,
  onBack,
  onUpdated,
}: DeliveryDetailScreenProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deliveryOtp, setDeliveryOtp] = useState('');

  const runAction = async (fn: () => Promise<RiderAssignment>) => {
    setBusy(true);
    setError(null);
    try {
      const updated = await fn();
      onUpdated(updated);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Action failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.container}>
      <Pressable onPress={onBack} style={styles.backBtn}>
        <Text style={styles.backText}>← Back to Assignments</Text>
      </Pressable>

      <View style={styles.card}>
        <Text style={styles.orderNumber}>{assignment.orderNumber}</Text>
        <Text style={styles.status}>
          Assignment: {assignment.assignmentStatus} · Order: {assignment.orderStatus}
        </Text>

        <Text style={styles.label}>Pickup</Text>
        <Text style={styles.value}>Dark Store #{assignment.storeId ?? '-'}</Text>

        <Text style={styles.label}>Drop</Text>
        <Text style={styles.value}>{assignment.deliveryRecipientName}</Text>
        <Text style={styles.subvalue}>
          {assignment.deliveryAddressLine} ({assignment.deliveryPincode})
        </Text>

        <Text style={styles.label}>Payout</Text>
        <Text style={styles.value}>₹{(assignment.payoutPaise / 100).toFixed(0)}</Text>
      </View>

      {error && <Text style={styles.error}>{error}</Text>}

      {busy ? (
        <ActivityIndicator style={{ marginTop: 16 }} />
      ) : (
        <View style={styles.actions}>
          {assignment.assignmentStatus === 'OFFERED' && (
            <>
              <Pressable
                style={styles.button}
                onPress={() => runAction(() => acceptAssignment(session.accessToken, assignment.assignmentId))}
              >
                <Text style={styles.buttonText}>Accept Assignment</Text>
              </Pressable>
              <Pressable
                style={[styles.button, { backgroundColor: '#be123c' }]}
                onPress={() => runAction(() => rejectAssignment(session.accessToken, assignment.assignmentId))}
              >
                <Text style={styles.buttonText}>Reject Assignment</Text>
              </Pressable>
            </>
          )}

          {assignment.assignmentStatus === 'ACCEPTED' && assignment.orderStatus === 'READY_FOR_PICKUP' && (
            <Pressable
              style={styles.button}
              onPress={() => runAction(() => pickupOrder(session.accessToken, assignment.assignmentId))}
            >
              <Text style={styles.buttonText}>Mark Picked Up</Text>
            </Pressable>
          )}

          {assignment.assignmentStatus === 'ACCEPTED' && assignment.orderStatus === 'PICKED_UP' && (
            <Pressable
              style={styles.button}
              onPress={() => runAction(() => markOutForDelivery(session.accessToken, assignment.assignmentId))}
            >
              <Text style={styles.buttonText}>Start Delivery (In Transit)</Text>
            </Pressable>
          )}

          {assignment.assignmentStatus === 'ACCEPTED' && assignment.orderStatus === 'OUT_FOR_DELIVERY' && (
            <>
              <TextInput
                style={{
                  borderWidth: 1,
                  borderColor: '#cbd5e1',
                  borderRadius: 10,
                  paddingHorizontal: 14,
                  paddingVertical: 10,
                  fontSize: 16,
                  fontWeight: '700',
                  letterSpacing: 4,
                  color: '#0f172a',
                  backgroundColor: '#f8fafc',
                  marginBottom: 10,
                }}
                placeholder="Enter 4-digit Customer OTP"
                placeholderTextColor="#94a3b8"
                keyboardType="number-pad"
                maxLength={6}
                value={deliveryOtp}
                onChangeText={setDeliveryOtp}
              />
              <Pressable
                style={styles.button}
                onPress={() => runAction(() => markDelivered(session.accessToken, assignment.assignmentId, deliveryOtp.trim()))}
              >
                <Text style={styles.buttonText}>Verify OTP & Mark Delivered</Text>
              </Pressable>
              <Pressable
                style={[styles.button, { backgroundColor: '#be123c' }]}
                onPress={() => runAction(() => markDeliveryFailed(session.accessToken, assignment.assignmentId))}
              >
                <Text style={styles.buttonText}>Mark Delivery Failed</Text>
              </Pressable>
            </>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc', padding: 16, paddingTop: 48 },
  backBtn: { marginBottom: 16 },
  backText: { color: '#059669', fontWeight: '700', fontSize: 14 },
  card: { backgroundColor: '#fff', borderRadius: 12, padding: 16, borderWidth: 1, borderColor: '#e2e8f0' },
  orderNumber: { fontSize: 20, fontWeight: '800', color: '#0f172a' },
  status: { fontSize: 13, color: '#059669', fontWeight: '600', marginTop: 4 },
  label: { fontSize: 12, color: '#64748b', marginTop: 14, textTransform: 'uppercase' },
  value: { fontSize: 15, fontWeight: '600', color: '#0f172a', marginTop: 2 },
  subvalue: { fontSize: 13, color: '#475569', marginTop: 2 },
  error: { backgroundColor: '#ffe4e6', color: '#9f1239', padding: 10, borderRadius: 8, marginTop: 12 },
  actions: { marginTop: 20, gap: 10 },
  button: { backgroundColor: '#059669', borderRadius: 10, padding: 14, alignItems: 'center' },
  buttonText: { color: '#fff', fontWeight: '700', fontSize: 15 },
});
