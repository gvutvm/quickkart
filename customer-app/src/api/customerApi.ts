import { API_BASE_URL } from '../config';
import type {
  ApiResponse,
  Category,
  CheckoutQuote,
  CustomerAddress,
  CustomerProfile,
  CustomerSession,
  OrderConfirmation,
  PagedResponse,
  PaymentMethod,
  ProductCatalogueItem,
  Store,
} from '../types/customer';

async function requestJson<T>(path: string, token?: string | null, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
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

export async function loginCustomer(identifier: string, password: string): Promise<CustomerSession> {
  const res = await requestJson<ApiResponse<CustomerSession>>('/auth/login', null, {
    method: 'POST',
    body: JSON.stringify({ identifier, password }),
  });
  return res.data;
}

export async function registerCustomer(
  fullName: string,
  phoneNumber: string,
  email: string,
  password: string
): Promise<CustomerSession> {
  const res = await requestJson<ApiResponse<CustomerSession>>('/auth/register', null, {
    method: 'POST',
    body: JSON.stringify({ fullName, phoneNumber, email, password }),
  });
  return res.data;
}

export async function googleSignIn(email: string, fullName: string): Promise<CustomerSession> {
  const res = await requestJson<ApiResponse<CustomerSession>>('/auth/google', null, {
    method: 'POST',
    body: JSON.stringify({ email, fullName }),
  });
  return res.data;
}

export async function resolveNearestStore(latitude: number, longitude: number): Promise<Store> {
  const res = await requestJson<ApiResponse<Store>>(
    `/serviceability?latitude=${latitude}&longitude=${longitude}`
  );
  return res.data;
}

export async function getCustomerProfile(token?: string | null): Promise<CustomerProfile> {
  const res = await requestJson<ApiResponse<CustomerProfile>>('/customer/profile', token);
  return res.data;
}

export async function getActiveStores(): Promise<Store[]> {
  const res = await requestJson<ApiResponse<Store[]>>('/stores');
  return res.data;
}

export async function getCategories(): Promise<Category[]> {
  const res = await requestJson<ApiResponse<Category[]>>('/catalogue/categories');
  return res.data;
}

export async function browseProducts(
  storeId: number,
  categoryId?: number | null,
  search?: string
): Promise<ProductCatalogueItem[]> {
  const params = new URLSearchParams({ storeId: String(storeId), page: '0', size: '40' });
  if (categoryId != null) params.set('categoryId', String(categoryId));
  if (search && search.trim()) params.set('search', search.trim());
  const res = await requestJson<PagedResponse<ProductCatalogueItem>>(`/catalogue/products?${params.toString()}`);
  return res.data;
}

export async function getCustomerAddresses(token?: string | null): Promise<CustomerAddress[]> {
  const res = await requestJson<ApiResponse<CustomerAddress[]>>('/customer/addresses', token);
  return res.data;
}

export async function createCustomerAddress(
  payload: {
    label: string;
    recipientName: string;
    recipientPhone: string;
    flatHouseNo: string;
    buildingStreet: string;
    pincode: string;
  },
  token?: string | null
): Promise<CustomerAddress> {
  const res = await requestJson<ApiResponse<CustomerAddress>>('/customer/addresses', token, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function updateCustomerAddress(
  addressId: number,
  payload: {
    label: string;
    recipientName: string;
    recipientPhone: string;
    flatHouseNo: string;
    buildingStreet: string;
    pincode: string;
  },
  token?: string | null
): Promise<CustomerAddress> {
  const res = await requestJson<ApiResponse<CustomerAddress>>(`/customer/addresses/${addressId}`, token, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function calculateQuote(
  storeId: number,
  items: { productId: number; quantity: number }[],
  token?: string | null,
  couponCode?: string | null
): Promise<CheckoutQuote> {
  const res = await requestJson<ApiResponse<CheckoutQuote>>('/checkout/quote', token, {
    method: 'POST',
    body: JSON.stringify({ storeId, couponCode: couponCode || undefined, items }),
  });
  return res.data;
}

export async function placeOrder(
  payload: {
    storeId: number;
    addressId?: number;
    deliveryAddress?: {
      recipientName: string;
      recipientPhone: string;
      addressLine: string;
      pincode: string;
    };
    paymentMethod: PaymentMethod;
    couponCode?: string;
    items: { productId: number; quantity: number }[];
  },
  idempotencyKey: string,
  token?: string | null
): Promise<OrderConfirmation> {
  const res = await requestJson<ApiResponse<OrderConfirmation>>('/orders', token, {
    method: 'POST',
    headers: { 'Idempotency-Key': idempotencyKey },
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function getOrder(orderId: number, token?: string | null): Promise<OrderConfirmation> {
  const res = await requestJson<ApiResponse<OrderConfirmation>>(`/orders/${orderId}`, token);
  return res.data;
}

export async function cancelOrder(orderId: number, token?: string | null): Promise<OrderConfirmation> {
  const res = await requestJson<ApiResponse<OrderConfirmation>>(`/orders/${orderId}/cancel`, token, {
    method: 'POST',
  });
  return res.data;
}
