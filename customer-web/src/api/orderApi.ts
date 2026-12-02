import type { ApiResponse } from '../types/catalogue';
import type {
  CheckoutQuote,
  CustomerAddress,
  OrderConfirmation,
  PaymentMethod,
} from '../types/cart';

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? '/api/v1';

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    const message =
      body && typeof body === 'object' && 'message' in body
        ? String((body as { message: string }).message)
        : `Request failed (${response.status})`;
    throw new Error(message);
  }
  return body as T;
}

export async function getCustomerAddresses(): Promise<CustomerAddress[]> {
  const res = await requestJson<ApiResponse<CustomerAddress[]>>(`${API_BASE}/customer/addresses`);
  return res.data;
}

export async function calculateCheckoutQuote(
  storeId: number,
  items: { productId: number; quantity: number }[]
): Promise<CheckoutQuote> {
  const res = await requestJson<ApiResponse<CheckoutQuote>>(`${API_BASE}/checkout/quote`, {
    method: 'POST',
    body: JSON.stringify({ storeId, items }),
  });
  return res.data;
}

export interface PlaceOrderPayload {
  storeId: number;
  addressId?: number;
  deliveryAddress?: {
    recipientName: string;
    recipientPhone: string;
    addressLine: string;
    landmark?: string;
    pincode: string;
  };
  paymentMethod: PaymentMethod;
  items: { productId: number; quantity: number }[];
}

export async function placeOrder(
  payload: PlaceOrderPayload,
  idempotencyKey: string
): Promise<OrderConfirmation> {
  const res = await requestJson<ApiResponse<OrderConfirmation>>(`${API_BASE}/orders`, {
    method: 'POST',
    headers: { 'Idempotency-Key': idempotencyKey },
    body: JSON.stringify(payload),
  });
  return res.data;
}
