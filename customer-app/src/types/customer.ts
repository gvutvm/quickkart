export interface Store {
  id: number;
  name: string;
  code: string;
  addressLine: string;
  city: string;
  pincode: string;
  serviceRadiusMeters: number;
  status: string;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  parentId: number | null;
  imageUrl: string | null;
  displayOrder: number;
}

export interface ProductCatalogueItem {
  id: number;
  sku: string;
  name: string;
  description: string | null;
  categoryId: number;
  categoryName: string;
  imageUrl: string | null;
  unit: string;
  mrpPaise: number;
  sellingPricePaise: number;
  taxRatePercent: number;
  availableQuantity: number;
  inStock: boolean;
}

export interface CartItem {
  product: ProductCatalogueItem;
  quantity: number;
}

export type PaymentMethod = 'SIMULATED_UPI' | 'SIMULATED_CARD' | 'CASH_ON_DELIVERY';

export interface CustomerAddress {
  id: number;
  label: string;
  recipientName: string;
  recipientPhone: string;
  flatHouseNo: string;
  buildingStreet: string;
  landmark: string | null;
  city: string;
  state: string;
  pincode: string;
  isDefault: boolean;
}

export interface CheckoutQuote {
  storeId: number;
  itemSubtotalPaise: number;
  itemDiscountPaise: number;
  couponDiscountPaise?: number;
  deliveryFeePaise: number;
  platformFeePaise: number;
  taxPaise: number;
  totalAmountPaise: number;
}

export interface OrderConfirmation {
  id: number;
  orderNumber: string;
  status: string;
  storeId: number;
  storeName: string;
  deliveryRecipientName: string;
  deliveryRecipientPhone: string;
  deliveryAddressLine: string;
  deliveryPincode: string;
  totalAmountPaise: number;
  paymentMethod: PaymentMethod;
  paymentStatus: string;
  placedAt: string;
  reservationExpiresAt: string;
  deliveryOtp?: string | null;
  items: {
    productId: number;
    sku: string;
    productName: string;
    unit: string;
    quantity: number;
    lineTotalPaise: number;
  }[];
}

export interface CustomerSession {
  userId: number;
  fullName: string;
  phoneNumber: string;
  roles: string[];
  accessToken: string;
}

export interface CustomerProfile {
  userId: number;
  fullName: string;
  phoneNumber: string;
  email: string | null;
  totalOrders: number;
  totalSpentPaise: number;
  orders: {
    id: number;
    orderNumber: string;
    status: string;
    totalAmountPaise: number;
    placedAt: string;
  }[];
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message: string;
}

export interface PagedResponse<T> {
  success: boolean;
  data: T[];
  pagination: {
    page: number;
    size: number;
    totalElements: number;
    totalPages: number;
    isLast: boolean;
  };
}
