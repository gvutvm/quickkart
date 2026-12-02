import type { ProductCatalogueItem } from './catalogue';

export interface CartItem {
  product: ProductCatalogueItem;
  quantity: number;
}

export interface CartState {
  storeId: number;
  items: CartItem[];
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

export interface QuoteItem {
  productId: number;
  sku: string;
  name: string;
  unit: string;
  unitMrpPaise: number;
  unitSellingPricePaise: number;
  quantity: number;
  lineTotalPaise: number;
  availableQuantity: number;
  inStock: boolean;
}

export interface CheckoutQuote {
  storeId: number;
  items: QuoteItem[];
  itemSubtotalPaise: number;
  itemDiscountPaise: number;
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
  itemSubtotalPaise: number;
  itemDiscountPaise: number;
  deliveryFeePaise: number;
  platformFeePaise: number;
  taxPaise: number;
  totalAmountPaise: number;
  paymentMethod: PaymentMethod;
  paymentStatus: string;
  placedAt: string;
  reservationExpiresAt: string;
  items: {
    productId: number;
    sku: string;
    productName: string;
    unit: string;
    unitMrpPaise: number;
    unitSellingPricePaise: number;
    quantity: number;
    lineTotalPaise: number;
  }[];
}
