import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { cancelOrder, getOrder } from '../api/customerApi';
import type { OrderConfirmation } from '../types/customer';

interface OrderTrackingScreenProps {
  initialOrder: OrderConfirmation;
  token: string | null;
  onContinueShopping: () => void;
}

const TIMELINE_STEPS = [
  'PLACED',
  'ACCEPTED',
  'PICKING',
  'READY_FOR_PICKUP',
  'PICKED_UP',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
];

export function OrderTrackingScreen({
  initialOrder,
  token,
  onContinueShopping,
}: OrderTrackingScreenProps) {
  const [order, setOrder] = useState<OrderConfirmation>(initialOrder);

  useEffect(() => {
    const timer = setInterval(() => {
      getOrder(order.id, token).then(setOrder).catch(() => {});
    }, 5000);
    return () => clearInterval(timer);
  }, [order.id, token]);

  const currentIdx = TIMELINE_STEPS.indexOf(order.status);

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.badge}>Order {order.status}</Text>
      <Text style={styles.title}>{order.orderNumber}</Text>
      <Text style={styles.subtitle}>
        {order.storeName} · Total ₹{(order.totalAmountPaise / 100).toFixed(0)} ({order.paymentStatus})
      </Text>

      {order.deliveryOtp && order.status !== 'DELIVERED' && order.status !== 'CANCELLED' && (
        <View style={[styles.card, { backgroundColor: '#ecfdf5', borderColor: '#6ee7b7', marginBottom: 16 }]}>
          <Text style={[styles.section, { color: '#065f46', marginBottom: 4 }]}>Delivery OTP</Text>
          <Text style={{ fontSize: 28, fontWeight: '800', color: '#047857', letterSpacing: 6 }}>
            {order.deliveryOtp}
          </Text>
          <Text style={{ fontSize: 12, color: '#065f46', marginTop: 4 }}>
            Share this 4-digit OTP with your delivery partner at doorstep.
          </Text>
        </View>
      )}

      <View style={styles.card}>
        <Text style={styles.section}>Live Order Timeline</Text>
        {TIMELINE_STEPS.map((step, idx) => {
          const reached = currentIdx >= idx;
          return (
            <View key={step} style={styles.stepRow}>
              <View style={[styles.dot, reached && styles.dotActive]} />
              <Text style={[styles.stepText, reached && styles.stepTextActive]}>
                {step.replace(/_/g, ' ')}
              </Text>
            </View>
          );
        })}
      </View>

      {order.status === 'PLACED' && (
        <Pressable
          style={[styles.btn, { backgroundColor: '#be123c', marginBottom: 10 }]}
          onPress={() => cancelOrder(order.id, token).then(setOrder).catch(() => {})}
        >
          <Text style={styles.btnText}>Cancel Order</Text>
        </Pressable>
      )}

      <Pressable style={styles.btn} onPress={onContinueShopping}>
        <Text style={styles.btnText}>Continue Shopping</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, backgroundColor: '#f8fafc', padding: 20, paddingTop: 56 },
  badge: { alignSelf: 'flex-start', backgroundColor: '#d1fae5', color: '#065f46', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99, fontSize: 12, fontWeight: '700' },
  title: { fontSize: 22, fontWeight: '800', color: '#0f172a', marginTop: 8 },
  subtitle: { fontSize: 13, color: '#64748b', marginTop: 4, marginBottom: 16 },
  card: { backgroundColor: '#fff', borderRadius: 12, padding: 16, borderWidth: 1, borderColor: '#e2e8f0', marginBottom: 20 },
  section: { fontSize: 14, fontWeight: '700', color: '#0f172a', marginBottom: 12 },
  stepRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 10, gap: 10 },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#cbd5e1' },
  dotActive: { backgroundColor: '#059669' },
  stepText: { fontSize: 13, color: '#94a3b8', fontWeight: '600' },
  stepTextActive: { color: '#0f172a' },
  btn: { backgroundColor: '#059669', borderRadius: 12, padding: 14, alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
});
