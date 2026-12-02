export interface LoginSession {
  userId: number;
  fullName: string;
  phoneNumber: string;
  email: string;
  storeId: number;
  roles: string[];
  accessToken: string;
}

export interface StoreOverview {
  placedCount: number;
  acceptedCount: number;
  pickingCount: number;
  readyForPickupCount: number;
}

export interface StoreOrderItem {
  id: number;
  productId: number;
  sku: string;
  productName: string;
  unit: string;
  quantity: number;
  unitSellingPricePaise: number;
  isPicked: boolean;
}

export interface StoreOrder {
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
}

export interface StoreInventoryItem {
  productId: number;
  sku: string;
  name: string;
  unit: string;
  onHandQuantity: number;
  reservedQuantity: number;
  availableQuantity: number;
  reorderThreshold: number;
  lowStock: boolean;
}
