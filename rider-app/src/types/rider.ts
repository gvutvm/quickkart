export interface RiderSession {
  userId: number;
  fullName: string;
  phoneNumber: string;
  roles: string[];
  accessToken: string;
}

export interface RiderProfile {
  userId: number;
  vehicleType: string;
  vehicleNumber: string | null;
  isOnline: boolean;
  isBusy: boolean;
  currentLatitude: number | null;
  currentLongitude: number | null;
  lastLocationTime: string | null;
}

export interface RiderEarningsProfile {
  userId: number;
  fullName: string;
  phoneNumber: string;
  vehicleType: string;
  vehicleNumber: string | null;
  isOnline: boolean;
  completedDeliveries: number;
  totalEarnedPaise: number;
  deliveries: {
    assignmentId: number;
    orderId: number;
    orderNumber: string;
    payoutPaise: number;
    completedAt: string | null;
  }[];
}

export interface RiderAssignment {
  assignmentId: number;
  orderId: number;
  orderNumber: string;
  orderStatus: string;
  assignmentStatus: string;
  storeId: number | null;
  deliveryRecipientName: string;
  deliveryAddressLine: string;
  deliveryPincode: string;
  payoutPaise: number;
  offeredAt: string;
}
