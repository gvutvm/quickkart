import type {
  AdminCategory,
  AdminCoupon,
  AdminInventory,
  AdminOrder,
  AdminOverview,
  AdminProduct,
  AdminStore,
  AdminUser,
  LoginSession,
} from '../types/admin';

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

export function loginAdmin(identifier: string, password: string): Promise<LoginSession> {
  return requestJson<LoginSession>(`${API_BASE}/auth/login`, undefined, {
    method: 'POST',
    body: JSON.stringify({ identifier, password }),
  });
}

export function getOverview(token: string): Promise<AdminOverview> {
  return requestJson<AdminOverview>(`${API_BASE}/admin/overview`, token);
}

export function listOrders(token: string, status?: string, storeId?: string): Promise<AdminOrder[]> {
  const params = new URLSearchParams();
  if (status) params.set('status', status);
  if (storeId) params.set('storeId', storeId);
  const qs = params.toString();
  return requestJson<AdminOrder[]>(`${API_BASE}/admin/orders${qs ? `?${qs}` : ''}`, token);
}

export function cancelOrder(token: string, orderId: number): Promise<void> {
  return requestJson<void>(`${API_BASE}/admin/orders/${orderId}/cancel`, token, {
    method: 'POST',
  });
}

export function listStores(token: string): Promise<AdminStore[]> {
  return requestJson<AdminStore[]>(`${API_BASE}/admin/stores`, token);
}

export function createStore(token: string, store: AdminStore): Promise<AdminStore> {
  return requestJson<AdminStore>(`${API_BASE}/admin/stores`, token, {
    method: 'POST',
    body: JSON.stringify(store),
  });
}

export function updateStoreStatus(token: string, storeId: number, status: string): Promise<void> {
  return requestJson<void>(`${API_BASE}/admin/stores/${storeId}/status`, token, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export function deleteStore(token: string, storeId: number, permanent = false): Promise<void> {
  return requestJson<void>(`${API_BASE}/admin/stores/${storeId}?permanent=${permanent}`, token, {
    method: 'DELETE',
  });
}

export function listCategories(token: string): Promise<AdminCategory[]> {
  return requestJson<AdminCategory[]>(`${API_BASE}/admin/categories`, token);
}

export function createCategory(token: string, category: AdminCategory): Promise<AdminCategory> {
  return requestJson<AdminCategory>(`${API_BASE}/admin/categories`, token, {
    method: 'POST',
    body: JSON.stringify(category),
  });
}

export function listProducts(token: string): Promise<AdminProduct[]> {
  return requestJson<AdminProduct[]>(`${API_BASE}/admin/products`, token);
}

export function createProduct(token: string, product: AdminProduct): Promise<AdminProduct> {
  return requestJson<AdminProduct>(`${API_BASE}/admin/products`, token, {
    method: 'POST',
    body: JSON.stringify(product),
  });
}

export function deleteProduct(token: string, productId: number): Promise<void> {
  return requestJson<void>(`${API_BASE}/admin/products/${productId}`, token, {
    method: 'DELETE',
  });
}

export function listInventory(token: string, storeId?: number): Promise<AdminInventory[]> {
  const qs = storeId != null ? `?storeId=${storeId}` : '';
  return requestJson<AdminInventory[]>(`${API_BASE}/admin/inventory${qs}`, token);
}

export function updateInventory(
  token: string,
  storeId: number,
  productId: number,
  onHandQuantity: number,
  reorderThreshold: number
): Promise<void> {
  return requestJson<void>(`${API_BASE}/admin/inventory`, token, {
    method: 'PUT',
    body: JSON.stringify({ storeId, productId, onHandQuantity, reorderThreshold }),
  });
}

export function listUsers(token: string): Promise<AdminUser[]> {
  return requestJson<AdminUser[]>(`${API_BASE}/admin/users`, token);
}

export function updateUserStatus(token: string, userId: number, status: string): Promise<void> {
  return requestJson<void>(`${API_BASE}/admin/users/${userId}/status`, token, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export function listCoupons(token: string): Promise<AdminCoupon[]> {
  return requestJson<AdminCoupon[]>(`${API_BASE}/admin/coupons`, token);
}

export function createCoupon(token: string, coupon: AdminCoupon): Promise<AdminCoupon> {
  return requestJson<AdminCoupon>(`${API_BASE}/admin/coupons`, token, {
    method: 'POST',
    body: JSON.stringify(coupon),
  });
}

export function toggleCoupon(token: string, couponId: number, isActive: boolean): Promise<void> {
  return requestJson<void>(`${API_BASE}/admin/coupons/${couponId}`, token, {
    method: 'PATCH',
    body: JSON.stringify({ isActive }),
  });
}

export function deleteCoupon(token: string, couponId: number): Promise<void> {
  return requestJson<void>(`${API_BASE}/admin/coupons/${couponId}`, token, {
    method: 'DELETE',
  });
}

export interface LowStockAlert {
  id: number;
  storeId: number;
  message: string;
  createdAt: string;
}

export function listLowStockAlerts(token: string): Promise<LowStockAlert[]> {
  return requestJson<LowStockAlert[]>(`${API_BASE}/admin/low-stock-alerts`, token);
}

export function dismissLowStockAlert(token: string, id: number): Promise<void> {
  return requestJson<void>(`${API_BASE}/admin/low-stock-alerts/${id}`, token, {
    method: 'DELETE',
  });
}
