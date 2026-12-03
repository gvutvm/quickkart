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
import {
  calculateQuote,
  createCustomerAddress,
  getCustomerAddresses,
  placeOrder,
  updateCustomerAddress,
} from '../api/customerApi';
import type {
  CartItem,
  CheckoutQuote,
  CustomerAddress,
  OrderConfirmation,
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
  const [showNewAddr, setShowNewAddr] = useState(false);
  const [editingAddrId, setEditingAddrId] = useState<number | null>(null);
  const [recipientName, setRecipientName] = useState('');
  const [recipientPhone, setRecipientPhone] = useState('');
  const [flatHouseNo, setFlatHouseNo] = useState('');
  const [buildingStreet, setBuildingStreet] = useState('');
  const [pincode, setPincode] = useState('');
  const [savingAddr, setSavingAddr] = useState(false);

  const [couponCode, setCouponCode] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<string | null>(null);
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
        else setShowNewAddr(true);
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : 'Checkout load failed'))
      .finally(() => setLoading(false));
  }, [storeId, items, token]);

  const handleSaveAddress = async () => {
    if (!recipientName.trim() || !recipientPhone.trim() || !flatHouseNo.trim() || !buildingStreet.trim() || !pincode.trim()) {
      setError('Please fill all address fields.');
      return;
    }
    setError(null);
    setSavingAddr(true);
    try {
      const payload = {
        label: 'Home',
        recipientName: recipientName.trim(),
        recipientPhone: recipientPhone.trim(),
        flatHouseNo: flatHouseNo.trim(),
        buildingStreet: buildingStreet.trim(),
        pincode: pincode.trim(),
      };
      if (editingAddrId != null) {
        const updated = await updateCustomerAddress(editingAddrId, payload, token);
        setAddresses((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
        setSelectedAddressId(updated.id);
      } else {
        const saved = await createCustomerAddress(payload, token);
        setAddresses((prev) => [saved, ...prev]);
        setSelectedAddressId(saved.id);
      }
      setEditingAddrId(null);
      setShowNewAddr(false);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save address');
    } finally {
      setSavingAddr(false);
    }
  };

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
                recipientName: recipientName.trim() || 'Customer',
                recipientPhone: recipientPhone.trim() || '+919876543210',
                addressLine: `${flatHouseNo.trim()}, ${buildingStreet.trim()}`.trim(),
                pincode: pincode.trim() || '560034',
              },
          paymentMethod: 'CASH_ON_DELIVERY',
          couponCode: (appliedCoupon || couponCode).trim() || undefined,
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
        <ActivityIndicator style={{ marginTop: 24 }} color="#0C831F" />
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
            <View style={styles.row}>
              <Text style={styles.section}>Delivery Address</Text>
              <Pressable onPress={() => setShowNewAddr(!showNewAddr)}>
                <Text style={styles.linkText}>{showNewAddr ? 'Cancel' : '+ Add New Address'}</Text>
              </Pressable>
            </View>

            {showNewAddr && (
              <View style={{ marginBottom: 10 }}>
                <TextInput style={styles.input} placeholder="Recipient Name" placeholderTextColor="#64748b" value={recipientName} onChangeText={setRecipientName} />
                <TextInput style={styles.input} placeholder="Phone Number" placeholderTextColor="#64748b" value={recipientPhone} onChangeText={setRecipientPhone} />
                <TextInput style={styles.input} placeholder="Flat / House No." placeholderTextColor="#64748b" value={flatHouseNo} onChangeText={setFlatHouseNo} />
                <TextInput style={styles.input} placeholder="Street / Area / Landmark" placeholderTextColor="#64748b" value={buildingStreet} onChangeText={setBuildingStreet} />
                <TextInput style={styles.input} placeholder="Pincode" placeholderTextColor="#64748b" value={pincode} onChangeText={setPincode} />
                <Pressable style={styles.saveAddrBtn} onPress={handleSaveAddress} disabled={savingAddr}>
                  <Text style={styles.saveAddrText}>{savingAddr ? 'Saving...' : 'Save Address'}</Text>
                </Pressable>
              </View>
            )}

            {addresses.map((a) => (
              <Pressable
                key={a.id}
                style={[styles.addrOption, selectedAddressId === a.id && styles.addrActive]}
                onPress={() => setSelectedAddressId(a.id)}
              >
                <View style={styles.row}>
                  <Text style={styles.addrLabel}>{a.label} · {a.recipientName}</Text>
                  <Pressable
                    onPress={() => {
                      setEditingAddrId(a.id);
                      setRecipientName(a.recipientName);
                      setRecipientPhone(a.recipientPhone);
                      setFlatHouseNo(a.flatHouseNo);
                      setBuildingStreet(a.buildingStreet);
                      setPincode(a.pincode);
                      setShowNewAddr(true);
                    }}
                  >
                    <Text style={styles.linkText}>Edit</Text>
                  </Pressable>
                </View>
                <Text style={styles.addrSub}>{a.flatHouseNo}, {a.buildingStreet}, {a.pincode}</Text>
              </Pressable>
            ))}
          </View>

          <View style={styles.card}>
            <Text style={styles.section}>Coupon Code</Text>
            <View style={styles.couponRow}>
              <TextInput
                style={[styles.input, { flex: 1, marginBottom: 0 }]}
                placeholder="Enter coupon (e.g. WELCOME50)"
                placeholderTextColor="#64748b"
                value={couponCode}
                onChangeText={setCouponCode}
                autoCapitalize="characters"
              />
              <Pressable
                style={styles.applyBtn}
                onPress={async () => {
                  setError(null);
                  const code = couponCode.trim().toUpperCase();
                  if (!code) return;
                  try {
                    const updatedQuote = await calculateQuote(
                      storeId,
                      items.map((i) => ({ productId: i.product.id, quantity: i.quantity })),
                      token,
                      code
                    );
                    setQuote(updatedQuote);
                    setAppliedCoupon(code);
                  } catch (err: unknown) {
                    setAppliedCoupon(null);
                    setError(err instanceof Error ? err.message : 'Invalid coupon');
                  }
                }}
              >
                <Text style={styles.applyText}>Apply</Text>
              </Pressable>
            </View>
            {appliedCoupon && (
              <Text style={styles.appliedNote}>Coupon "{appliedCoupon}" will be applied at checkout</Text>
            )}
          </View>

          <View style={styles.card}>
            <Text style={styles.section}>Payment Method</Text>
            <View style={styles.codBox}>
              <Text style={styles.codText}>✓ Cash on Delivery (Selected)</Text>
            </View>
            <Text style={styles.upiSoon}>UPI / Card payments — Available soon</Text>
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
              {(quote.couponDiscountPaise ?? 0) > 0 && (
                <View style={styles.row}>
                  <Text style={{ color: '#0C831F', fontWeight: '700' }}>Coupon Discount</Text>
                  <Text style={{ color: '#0C831F', fontWeight: '700' }}>
                    -₹{((quote.couponDiscountPaise ?? 0) / 100).toFixed(0)}
                  </Text>
                </View>
              )}
              <View style={[styles.row, { marginTop: 8 }]}>
                <Text style={styles.totalLabel}>Total (COD)</Text>
                <Text style={styles.totalLabel}>₹{(quote.totalAmountPaise / 100).toFixed(0)}</Text>
              </View>
            </View>
          )}

          <Pressable style={styles.placeBtn} onPress={handlePlaceOrder} disabled={submitting}>
            {submitting ? (
              <ActivityIndicator color="#ffffff" />
            ) : (
              <Text style={styles.placeBtnText}>Place Order (Cash on Delivery)</Text>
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
  backText: { color: '#0C831F', fontWeight: '800' },
  title: { fontSize: 22, fontWeight: '900', color: '#0f172a', marginBottom: 14 },
  error: { backgroundColor: '#ffe4e6', color: '#9f1239', padding: 10, borderRadius: 8, marginBottom: 10 },
  empty: { textAlign: 'center', color: '#64748b', marginTop: 40 },
  card: { backgroundColor: '#ffffff', borderRadius: 12, padding: 14, marginBottom: 12, borderWidth: 1, borderColor: '#e2e8f0' },
  section: { fontSize: 13, fontWeight: '800', color: '#0f172a', marginBottom: 8 },
  linkText: { fontSize: 12, fontWeight: '800', color: '#0C831F' },
  row: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  itemText: { fontSize: 13, color: '#334155' },
  itemPrice: { fontSize: 13, fontWeight: '700', color: '#0f172a' },
  addrOption: { padding: 10, borderRadius: 8, borderWidth: 1, borderColor: '#cbd5e1', marginBottom: 6 },
  addrActive: { borderColor: '#0C831F', backgroundColor: '#f0fdf4' },
  addrLabel: { fontSize: 13, fontWeight: '700', color: '#0f172a' },
  addrSub: { fontSize: 12, color: '#64748b' },
  input: { borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, padding: 10, marginBottom: 8, color: '#0f172a', backgroundColor: '#f8fafc' },
  saveAddrBtn: { backgroundColor: '#1e293b', borderRadius: 8, padding: 10, alignItems: 'center' },
  saveAddrText: { color: '#ffffff', fontWeight: '700', fontSize: 13 },
  couponRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  applyBtn: { backgroundColor: '#0C831F', borderRadius: 8, paddingHorizontal: 14, paddingVertical: 11 },
  applyText: { color: '#ffffff', fontWeight: '800', fontSize: 13 },
  appliedNote: { fontSize: 12, color: '#0C831F', fontWeight: '700', marginTop: 6 },
  codBox: { backgroundColor: '#f0fdf4', borderWidth: 1.5, borderColor: '#0C831F', borderRadius: 8, padding: 10 },
  codText: { color: '#0C831F', fontWeight: '800', fontSize: 13 },
  upiSoon: { fontSize: 12, color: '#64748b', marginTop: 6, fontStyle: 'italic' },
  totalLabel: { fontSize: 16, fontWeight: '900', color: '#0f172a' },
  placeBtn: { backgroundColor: '#0C831F', borderRadius: 12, padding: 15, alignItems: 'center', marginTop: 4 },
  placeBtnText: { color: '#ffffff', fontWeight: '800', fontSize: 15 },
});
