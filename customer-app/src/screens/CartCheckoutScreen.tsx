import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { calculateQuote, getCustomerAddresses, placeOrder } from '../api/customerApi';
import type {
  CartItem,
  CheckoutQuote,
  CustomerAddress,
  OrderConfirmation,
  PaymentMethod,
} from '../types/customer';

interface CartCheckoutScreenProps {
  storeId: number;
  token: string | null;
  items: CartItem[];
  onBack: () => void;
  onOrderPlaced: (order: OrderConfirmation) => void;
}

export function CartCheckoutScreen({
  storeId,
  token,
  items,
  onBack,
  onOrderPlaced,
}: CartCheckoutScreenProps) {
  const [quote, setQuote] = useState<CheckoutQuote | null>(null);
  const [addresses, setAddresses] = useState<CustomerAddress[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<number | null>(null);
  const [couponCode, setCouponCode] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('SIMULATED_UPI');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (items.length === 0) {
      setLoading(false);
      return;
    }
    const payload = items.map((i) => ({ productId: i.product.id, quantity: i.quantity }));
    Promise.all([calculateQuote(storeId, payload, token), getCustomerAddresses(token)])
      .then(([q, addrs]) => {
        setQuote(q);
        setAddresses(addrs);
        if (addrs.length > 0) setSelectedAddressId(addrs[0].id);
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : 'Checkout load failed'))
      .finally(() => setLoading(false));
  }, [storeId, items, token]);

  const handlePlaceOrder = async () => {
    setError(null);
    setSubmitting(true);
    try {
      const idempotencyKey = `rn-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const order = await placeOrder(
        {
          storeId,
          addressId: selectedAddressId ?? undefined,
          deliveryAddress: selectedAddressId
            ? undefined
            : {
                recipientName: 'Guest Customer',
                recipientPhone: '+919876543210',
                addressLine: 'Koramangala 4th Block, Bengaluru',
                pincode: '560034',
              },
          paymentMethod,
          couponCode: couponCode.trim() || undefined,
          items: items.map((i) => ({ productId: i.product.id, quantity: i.quantity })),
        },
        idempotencyKey,
        token
      );
      onOrderPlaced(order);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Order placement failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Pressable onPress={onBack} style={styles.backBtn}>
        <Text style={styles.backText}>← Back to Catalogue</Text>
      </Pressable>
      <Text style={styles.title}>Cart & Checkout</Text>

      {error && <Text style={styles.error}>{error}</Text>}

      {items.length === 0 ? (
        <Text style={styles.empty}>Your cart is empty.</Text>
      ) : loading ? (
        <ActivityIndicator style={{ marginTop: 24 }} />
      ) : (
        <>
          <View style={styles.card}>
            <Text style={styles.section}>Items</Text>
            {items.map((i) => (
              <View key={i.product.id} style={styles.row}>
                <Text style={styles.itemText}>
                  {i.product.name} × {i.quantity}
                </Text>
                <Text style={styles.itemPrice}>
                  ₹{((i.product.sellingPricePaise * i.quantity) / 100).toFixed(0)}
                </Text>
              </View>
            ))}
          </View>

          <View style={styles.card}>
            <Text style={styles.section}>Delivery Address</Text>
            {addresses.map((a) => (
              <Pressable
                key={a.id}
                style={[styles.addrOption, selectedAddressId === a.id && styles.addrActive]}
                onPress={() => setSelectedAddressId(a.id)}
              >
                <Text style={styles.addrLabel}>{a.label} · {a.recipientName}</Text>
                <Text style={styles.addrSub}>{a.flatHouseNo}, {a.buildingStreet}, {a.pincode}</Text>
              </Pressable>
            ))}
          </View>

          <View style={styles.card}>
            <Text style={styles.section}>Coupon & Payment</Text>
            <TextInput
              style={styles.input}
              placeholder="Coupon code (optional)"
              value={couponCode}
              onChangeText={setCouponCode}
              autoCapitalize="characters"
            />
            <View style={styles.payRow}>
              {(['SIMULATED_UPI', 'SIMULATED_CARD', 'CASH_ON_DELIVERY'] as PaymentMethod[]).map((m) => (
                <Pressable
                  key={m}
                  style={[styles.payChip, paymentMethod === m && styles.payChipActive]}
                  onPress={() => setPaymentMethod(m)}
                >
                  <Text style={[styles.payText, paymentMethod === m && styles.payTextActive]}>
                    {m.replace('SIMULATED_', '')}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          {quote && (
            <View style={styles.card}>
              <View style={styles.row}>
                <Text>Subtotal</Text>
                <Text>₹{(quote.itemSubtotalPaise / 100).toFixed(0)}</Text>
              </View>
              <View style={styles.row}>
                <Text>Delivery + Platform</Text>
                <Text>₹{((quote.deliveryFeePaise + quote.platformFeePaise) / 100).toFixed(0)}</Text>
              </View>
              <View style={[styles.row, { marginTop: 8 }]}>
                <Text style={styles.totalLabel}>Total</Text>
                <Text style={styles.totalLabel}>₹{(quote.totalAmountPaise / 100).toFixed(0)}</Text>
              </View>
            </View>
          )}

          <Pressable style={styles.placeBtn} onPress={handlePlaceOrder} disabled={submitting}>
            {submitting ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.placeBtnText}>Place Order</Text>
            )}
          </Pressable>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, backgroundColor: '#f8fafc', padding: 16, paddingTop: 48 },
  backBtn: { marginBottom: 10 },
  backText: { color: '#059669', fontWeight: '700' },
  title: { fontSize: 22, fontWeight: '800', color: '#0f172a', marginBottom: 14 },
  error: { backgroundColor: '#ffe4e6', color: '#9f1239', padding: 10, borderRadius: 8, marginBottom: 10 },
  empty: { textAlign: 'center', color: '#64748b', marginTop: 40 },
  card: { backgroundColor: '#fff', borderRadius: 12, padding: 14, marginBottom: 12, borderWidth: 1, borderColor: '#e2e8f0' },
  section: { fontSize: 13, fontWeight: '700', color: '#0f172a', marginBottom: 8 },
  row: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  itemText: { fontSize: 13, color: '#334155' },
  itemPrice: { fontSize: 13, fontWeight: '700', color: '#0f172a' },
  addrOption: { padding: 10, borderRadius: 8, borderWidth: 1, borderColor: '#cbd5e1', marginBottom: 6 },
  addrActive: { borderColor: '#059669', backgroundColor: '#ecfdf5' },
  addrLabel: { fontSize: 13, fontWeight: '700' },
  addrSub: { fontSize: 12, color: '#64748b' },
  input: { borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, padding: 10, marginBottom: 10 },
  payRow: { flexDirection: 'row', gap: 8 },
  payChip: { flex: 1, padding: 8, borderRadius: 8, borderWidth: 1, borderColor: '#cbd5e1', alignItems: 'center' },
  payChipActive: { backgroundColor: '#059669', borderColor: '#059669' },
  payText: { fontSize: 11, fontWeight: '700', color: '#334155' },
  payTextActive: { color: '#fff' },
  totalLabel: { fontSize: 16, fontWeight: '800', color: '#0f172a' },
  placeBtn: { backgroundColor: '#059669', borderRadius: 12, padding: 15, alignItems: 'center', marginTop: 4 },
  placeBtnText: { color: '#fff', fontWeight: '800', fontSize: 15 },
});
