export interface LoginSession {
  userId: number;
  fullName: string;
  phoneNumber: string;
  email: string;
  roles: string[];
  accessToken: string;
}

export interface AdminOverview {
  totalOrders: number;
  activeStores: number;
  activeProducts: number;
  totalRiders: number;
  grossRevenuePaise: number;
}

export interface AdminStore {
  id?: number;
  name: string;
  code: string;
  addressLine: string;
  city: string;
  pincode: string;
  latitude: number;
  longitude: number;
  serviceRadiusMeters: number;
  status: string;
}

export interface AdminCategory {
  id?: number;
  name: string;
  slug: string;
  displayOrder: number;
  isActive: boolean;
}

export interface AdminProduct {
  id?: number;
  sku: string;
  name: string;
  categoryId: number;
  unit: string;
  mrpPaise: number;
  sellingPricePaise: number;
  taxRatePercent: number;
  isActive: boolean;
}

export interface AdminInventory {
  id: number;
  storeId: number;
  productId: number;
  productName: string;
  onHandQuantity: number;
  reservedQuantity: number;
  reorderThreshold: number;
}

export interface AdminUser {
  id: number;
  fullName: string;
  phoneNumber: string;
  email: string | null;
  status: string;
}

export interface AdminCoupon {
  id?: number;
  code: string;
  discountType: 'PERCENTAGE' | 'FIXED_AMOUNT';
  discountValue: number;
  minOrderValuePaise: number;
  maxDiscountPaise: number | null;
  isActive: boolean;
}

export interface AdminOrder {
  id: number;
  orderNumber: string;
  storeId: number;
  customerId: number;
  status: string;
  totalAmountPaise: number;
  placedAt: string;
}
