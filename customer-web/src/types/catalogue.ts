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

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message: string;
}

export interface PaginationMeta {
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  isLast: boolean;
}

export interface PagedResponse<T> {
  success: boolean;
  data: T[];
  pagination: PaginationMeta;
}
