import type {
  LoginSession,
  StoreInventoryItem,
  StoreOrder,
  StoreOverview,
} from '../types/storeManager';

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? '/api/v1';

interface ApiEnvelope<T> {
  success: boolean;
  data: T;
  message: string;
}

async function requestJson<T>(url: string, token?: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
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
  return (body as ApiEnvelope<T>).data;
}

export function loginStoreManager(identifier: string, password: string): Promise<LoginSession> {
  return requestJson<LoginSession>(`${API_BASE}/auth/login`, undefined, {
    method: 'POST',
    body: JSON.stringify({ identifier, password }),
  });
}

export function getOverview(token: string): Promise<StoreOverview> {
  return requestJson<StoreOverview>(`${API_BASE}/store-manager/overview`, token);
}

export function listStoreOrders(token: string, status?: string): Promise<StoreOrder[]> {
  const query = status ? `?status=${encodeURIComponent(status)}` : '';
  return requestJson<StoreOrder[]>(`${API_BASE}/store-manager/orders${query}`, token);
}

export function listStoreInventory(token: string): Promise<StoreInventoryItem[]> {
  return requestJson<StoreInventoryItem[]>(`${API_BASE}/store-manager/inventory`, token);
}

export function acceptOrder(token: string, orderId: number): Promise<StoreOrder> {
  return requestJson<StoreOrder>(`${API_BASE}/store-manager/orders/${orderId}/accept`, token, {
    method: 'POST',
  });
}

export function rejectOrder(token: string, orderId: number, reason: string): Promise<StoreOrder> {
  return requestJson<StoreOrder>(`${API_BASE}/store-manager/orders/${orderId}/reject`, token, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  });
}

export function startPicking(token: string, orderId: number): Promise<StoreOrder> {
  return requestJson<StoreOrder>(`${API_BASE}/store-manager/orders/${orderId}/start-picking`, token, {
    method: 'POST',
  });
}

export function pickOrderItem(token: string, orderId: number, itemId: number): Promise<StoreOrder> {
  return requestJson<StoreOrder>(
    `${API_BASE}/store-manager/orders/${orderId}/items/${itemId}/pick`,
    token,
    { method: 'POST' }
  );
}

export function packOrder(token: string, orderId: number): Promise<StoreOrder> {
  return requestJson<StoreOrder>(`${API_BASE}/store-manager/orders/${orderId}/pack`, token, {
    method: 'POST',
  });
}

export function handoverOrder(token: string, orderId: number, pickupToken: string): Promise<StoreOrder> {
  return requestJson<StoreOrder>(`${API_BASE}/store-manager/orders/${orderId}/handover`, token, {
    method: 'POST',
    body: JSON.stringify({ pickupToken }),
  });
}

export function sendLowStockAlert(
  token: string,
  productId: number,
  productName: string,
  availableQuantity: number
): Promise<void> {
  return requestJson<void>(`${API_BASE}/store-manager/inventory/alert`, token, {
    method: 'POST',
    body: JSON.stringify({ productId, productName, availableQuantity }),
  });
}
