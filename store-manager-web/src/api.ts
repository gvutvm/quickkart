const API_BASE = 'http://localhost:8080/api/v1';

type ApiResponse<T> = {
  success: boolean;
  data: T;
  message: string;
};

export type LoginResponse = {
  userId: number;
  fullName: string;
  phoneNumber: string;
  email: string;
  storeId: number | null;
  roles: string[];
  accessToken: string;
};

export type StoreOverview = {
  placedCount: number;
  acceptedCount: number;
  pickingCount: number;
  readyForPickupCount: number;
};

export type StoreOrderItem = {
  id: number;
  productId: number;
  sku: string;
  productName: string;
  unit: string;
  quantity: number;
  unitSellingPricePaise: number;
  isPicked: boolean;
};

export type StoreOrder = {
  id: number;
  orderNumber: string;
  status: string;
  storeId: number;
  deliveryRecipientName: string;
  deliveryRecipientPhone: string;
  deliveryAddressLine: string;
  deliveryPincode: string;
  totalAmountPaise: number;
  pickupToken: string | null;
  placedAt: string;
  acceptedAt: string | null;
  packedAt: string | null;
  pickedUpAt: string | null;
  items: StoreOrderItem[];
};

export type StoreInventoryItem = {
  productId: number;
  sku: string;
  name: string;
  unit: string;
  onHandQuantity: number;
  reservedQuantity: number;
  availableQuantity: number;
  reorderThreshold: number;
  lowStock: boolean;
};

async function request<T>(
  path: string,
  token?: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers);

  if (options.body) {
    headers.set('Content-Type', 'application/json');
  }

  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const result = await response.json().catch(() => null) as ApiResponse<T> | null;

  if (!response.ok || !result?.success) {
    throw new Error(result?.message || `Request failed (${response.status})`);
  }

  return result.data;
}

export const storeApi = {
  login(identifier: string, password: string) {
    return request<LoginResponse>('/auth/login', undefined, {
      method: 'POST',
      body: JSON.stringify({ identifier, password }),
    });
  },

  getOverview(token: string) {
    return request<StoreOverview>('/store-manager/overview', token);
  },

  getOrders(token: string) {
    return request<StoreOrder[]>('/store-manager/orders', token);
  },

  getInventory(token: string) {
    return request<StoreInventoryItem[]>('/store-manager/inventory', token);
  },

  acceptOrder(token: string, orderId: number) {
    return request<unknown>(
      `/store-manager/orders/${orderId}/accept`,
      token,
      { method: 'POST' }
    );
  },

  rejectOrder(token: string, orderId: number, reason: string) {
    return request<unknown>(
      `/store-manager/orders/${orderId}/reject`,
      token,
      {
        method: 'POST',
        body: JSON.stringify({ reason }),
      }
    );
  },

  startPicking(token: string, orderId: number) {
    return request<unknown>(
      `/store-manager/orders/${orderId}/start-picking`,
      token,
      { method: 'POST' }
    );
  },

  pickItem(token: string, orderId: number, itemId: number) {
    return request<unknown>(
      `/store-manager/orders/${orderId}/items/${itemId}/pick`,
      token,
      { method: 'POST' }
    );
  },

  packOrder(token: string, orderId: number) {
    return request<unknown>(
      `/store-manager/orders/${orderId}/pack`,
      token,
      { method: 'POST' }
    );
  },

  handoverOrder(token: string, orderId: number, pickupToken: string) {
    return request<unknown>(
      `/store-manager/orders/${orderId}/handover`,
      token,
      {
        method: 'POST',
        body: JSON.stringify({ pickupToken }),
      }
    );
  },
};
