import { useEffect, useState } from 'react';
import {
  calculateCheckoutQuote,
  getCustomerAddresses,
  placeOrder,
} from '../api/orderApi';
import type {
  CartItem,
  CheckoutQuote,
  CustomerAddress,
  OrderConfirmation,
  PaymentMethod,
} from '../types/cart';
import { formatPaiseToInr } from '../utils/currency';

interface CheckoutViewProps {
  storeId: number;
  storeName: string;
  items: CartItem[];
  onBackToCatalogue: () => void;
  onOrderSuccess: () => void;
}

export function CheckoutView({
  storeId,
  storeName,
  items,
  onBackToCatalogue,
  onOrderSuccess,
}: CheckoutViewProps) {
  const [quote, setQuote] = useState<CheckoutQuote | null>(null);
  const [addresses, setAddresses] = useState<CustomerAddress[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<number | 'NEW'>('NEW');
  const [recipientName, setRecipientName] = useState('');
  const [recipientPhone, setRecipientPhone] = useState('');
  const [addressLine, setAddressLine] = useState('');
  const [landmark, setLandmark] = useState('');
  const [pincode, setPincode] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('SIMULATED_UPI');

  const [loadingQuote, setLoadingQuote] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<OrderConfirmation | null>(null);
  const [idempotencyKey] = useState(() => crypto.randomUUID());

  useEffect(() => {
    let active = true;
    setLoadingQuote(true);
    setError(null);

    const payloadItems = items.map((i) => ({
      productId: i.product.id,
      quantity: i.quantity,
    }));

    Promise.all([
      calculateCheckoutQuote(storeId, payloadItems),
      getCustomerAddresses(),
    ])
      .then(([quoteRes, addrRes]) => {
        if (!active) return;
        setQuote(quoteRes);
        setAddresses(addrRes);
        if (addrRes.length > 0) {
          setSelectedAddressId(addrRes[0].id);
        }
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Failed to load checkout details');
      })
      .finally(() => {
        if (active) setLoadingQuote(false);
      });

    return () => {
      active = false;
    };
  }, [storeId, items]);

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (selectedAddressId === 'NEW') {
      if (!recipientName.trim() || !recipientPhone.trim() || !addressLine.trim() || !pincode.trim()) {
        setError('Please fill in all required delivery address fields.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const order = await placeOrder(
        {
          storeId,
          addressId: selectedAddressId === 'NEW' ? undefined : selectedAddressId,
          deliveryAddress:
            selectedAddressId === 'NEW'
              ? {
                  recipientName: recipientName.trim(),
                  recipientPhone: recipientPhone.trim(),
                  addressLine: addressLine.trim(),
                  landmark: landmark.trim() || undefined,
                  pincode: pincode.trim(),
                }
              : undefined,
          paymentMethod,
          items: items.map((i) => ({
            productId: i.product.id,
            quantity: i.quantity,
          })),
        },
        idempotencyKey
      );
      setConfirmation(order);
      onOrderSuccess();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Order placement failed');
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmation) {
    return (
      <section className="mx-auto max-w-2xl rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm">
        <div className="mb-4 inline-flex rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">
          Order {confirmation.status} · Payment {confirmation.paymentStatus}
        </div>
        <h1 className="text-2xl font-extrabold text-slate-900">Order Confirmed!</h1>
        <p className="mt-1 text-sm text-slate-600">
          Order <span className="font-semibold text-slate-900">{confirmation.orderNumber}</span>{' '}
          (ID #{confirmation.id}) has been placed with {confirmation.storeName}.
        </p>

        <div className="mt-5 rounded-xl bg-slate-50 p-4 text-sm">
          <p className="font-semibold text-slate-800">Delivery To</p>
          <p className="mt-1 text-slate-700">
            {confirmation.deliveryRecipientName} ({confirmation.deliveryRecipientPhone})
          </p>
          <p className="text-slate-600">
            {confirmation.deliveryAddressLine} — {confirmation.deliveryPincode}
          </p>
          <p className="mt-2 text-xs text-slate-500">
            Inventory reserved until {new Date(confirmation.reservationExpiresAt).toLocaleTimeString()}
          </p>
        </div>

        <ul className="mt-5 divide-y divide-slate-100 border-t border-b border-slate-100">
          {confirmation.items.map((item) => (
            <li key={item.productId} className="flex items-center justify-between py-2.5 text-sm">
              <span className="text-slate-700">
                {item.productName} ({item.unit}) × {item.quantity}
              </span>
              <span className="font-semibold text-slate-900">
                {formatPaiseToInr(item.lineTotalPaise)}
              </span>
            </li>
          ))}
        </ul>

        <div className="mt-4 flex items-center justify-between text-base font-bold text-slate-900">
          <span>Total Paid ({confirmation.paymentMethod})</span>
          <span>{formatPaiseToInr(confirmation.totalAmountPaise)}</span>
        </div>

        <button
          type="button"
          onClick={onBackToCatalogue}
          className="mt-6 w-full rounded-xl bg-emerald-600 py-3 text-sm font-semibold text-white hover:bg-emerald-700"
        >
          Continue Shopping
        </button>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-4xl">
      <button
        type="button"
        onClick={onBackToCatalogue}
        className="mb-4 text-sm font-medium text-emerald-700 hover:text-emerald-800"
      >
        ← Back to Catalogue
      </button>

      <h1 className="mb-6 text-2xl font-extrabold text-slate-900">Checkout · {storeName}</h1>

      {error && (
        <div className="mb-6 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          {error}
        </div>
      )}

      {loadingQuote ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Calculating server-verified prices and stock...
        </div>
      ) : (
        <form onSubmit={handlePlaceOrder} className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <h2 className="mb-3 text-base font-bold text-slate-900">1. Delivery Address</h2>
              <div className="space-y-2.5">
                {addresses.map((addr) => (
                  <label
                    key={addr.id}
                    className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm ${
                      selectedAddressId === addr.id
                        ? 'border-emerald-600 bg-emerald-50/40'
                        : 'border-slate-200'
                    }`}
                  >
                    <input
                      type="radio"
                      name="address"
                      checked={selectedAddressId === addr.id}
                      onChange={() => setSelectedAddressId(addr.id)}
                      className="mt-1"
                    />
                    <div>
                      <p className="font-semibold text-slate-900">
                        {addr.label} · {addr.recipientName} ({addr.recipientPhone})
                      </p>
                      <p className="text-slate-600">
                        {addr.flatHouseNo}, {addr.buildingStreet}, {addr.city} — {addr.pincode}
                      </p>
                    </div>
                  </label>
                ))}

                <label
                  className={`flex cursor-pointer items-center gap-3 rounded-lg border p-3 text-sm ${
                    selectedAddressId === 'NEW'
                      ? 'border-emerald-600 bg-emerald-50/40'
                      : 'border-slate-200'
                  }`}
                >
                  <input
                    type="radio"
                    name="address"
                    checked={selectedAddressId === 'NEW'}
                    onChange={() => setSelectedAddressId('NEW')}
                  />
                  <span className="font-semibold text-slate-900">Enter a new delivery address</span>
                </label>
              </div>

              {selectedAddressId === 'NEW' && (
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <input
                    type="text"
                    placeholder="Recipient Name *"
                    value={recipientName}
                    onChange={(e) => setRecipientName(e.target.value)}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    required
                  />
                  <input
                    type="tel"
                    placeholder="Phone Number *"
                    value={recipientPhone}
                    onChange={(e) => setRecipientPhone(e.target.value)}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    required
                  />
                  <input
                    type="text"
                    placeholder="Flat, Building, Street *"
                    value={addressLine}
                    onChange={(e) => setAddressLine(e.target.value)}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm sm:col-span-2"
                    required
                  />
                  <input
                    type="text"
                    placeholder="Landmark (optional)"
                    value={landmark}
                    onChange={(e) => setLandmark(e.target.value)}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                  <input
                    type="text"
                    placeholder="Pincode *"
                    value={pincode}
                    onChange={(e) => setPincode(e.target.value)}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    required
                  />
                </div>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <h2 className="mb-3 text-base font-bold text-slate-900">2. Payment Method (Simulated)</h2>
              <div className="grid gap-2.5 sm:grid-cols-3">
                {(['SIMULATED_UPI', 'SIMULATED_CARD', 'CASH_ON_DELIVERY'] as PaymentMethod[]).map(
                  (method) => (
                    <label
                      key={method}
                      className={`flex cursor-pointer items-center gap-2 rounded-lg border p-3 text-xs font-semibold ${
                        paymentMethod === method
                          ? 'border-emerald-600 bg-emerald-50/40 text-emerald-900'
                          : 'border-slate-200 text-slate-700'
                      }`}
                    >
                      <input
                        type="radio"
                        name="paymentMethod"
                        checked={paymentMethod === method}
                        onChange={() => setPaymentMethod(method)}
                      />
                      {method.replace(/_/g, ' ')}
                    </label>
                  )
                )}
              </div>
            </div>
          </div>

          <aside className="h-fit rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="mb-3 text-base font-bold text-slate-900">Order Summary</h2>
            {quote && (
              <>
                <ul className="space-y-2 border-b border-slate-100 pb-3 text-sm">
                  {quote.items.map((item) => (
                    <li key={item.productId} className="flex justify-between gap-2">
                      <span className="text-slate-700">
                        {item.name} × {item.quantity}
                        {!item.inStock && (
                          <span className="ml-1 text-xs font-semibold text-rose-600">
                            (Only {item.availableQuantity} left)
                          </span>
                        )}
                      </span>
                      <span className="font-medium text-slate-900">
                        {formatPaiseToInr(item.lineTotalPaise)}
                      </span>
                    </li>
                  ))}
                </ul>

                <dl className="mt-3 space-y-1.5 text-sm">
                  <div className="flex justify-between text-slate-600">
                    <dt>Item Subtotal</dt>
                    <dd>{formatPaiseToInr(quote.itemSubtotalPaise)}</dd>
                  </div>
                  <div className="flex justify-between text-emerald-700">
                    <dt>Item Savings</dt>
                    <dd>-{formatPaiseToInr(quote.itemDiscountPaise)}</dd>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <dt>Delivery Fee</dt>
                    <dd>{quote.deliveryFeePaise === 0 ? 'FREE' : formatPaiseToInr(quote.deliveryFeePaise)}</dd>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <dt>Platform Fee</dt>
                    <dd>{formatPaiseToInr(quote.platformFeePaise)}</dd>
                  </div>
                  <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-bold text-slate-900">
                    <dt>Total</dt>
                    <dd>{formatPaiseToInr(quote.totalAmountPaise)}</dd>
                  </div>
                </dl>

                <button
                  type="submit"
                  disabled={submitting || quote.items.some((i) => !i.inStock)}
                  className="mt-5 w-full rounded-xl bg-emerald-600 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-300"
                >
                  {submitting ? 'Placing Order...' : 'Place Order'}
                </button>
              </>
            )}
          </aside>
        </form>
      )}
    </section>
  );
}
