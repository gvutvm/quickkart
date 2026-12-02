import type {
  ApiResponse,
  Category,
  PagedResponse,
  ProductCatalogueItem,
  Store,
} from '../types/catalogue';

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? '/api/v1';

async function fetchJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal });
  if (!response.ok) {
    throw new Error(`Request failed (${response.status} ${response.statusText})`);
  }
  return response.json() as Promise<T>;
}

export async function getActiveStores(signal?: AbortSignal): Promise<Store[]> {
  const res = await fetchJson<ApiResponse<Store[]>>(`${API_BASE}/stores`, signal);
  return res.data;
}

export async function getCategories(signal?: AbortSignal): Promise<Category[]> {
  const res = await fetchJson<ApiResponse<Category[]>>(`${API_BASE}/catalogue/categories`, signal);
  return res.data;
}

export interface BrowseProductsParams {
  storeId: number;
  categoryId?: number | null;
  search?: string;
  page?: number;
  size?: number;
}

export async function browseProducts(
  params: BrowseProductsParams,
  signal?: AbortSignal
): Promise<PagedResponse<ProductCatalogueItem>> {
  const query = new URLSearchParams();
  query.set('storeId', String(params.storeId));
  if (params.categoryId != null) {
    query.set('categoryId', String(params.categoryId));
  }
  if (params.search && params.search.trim().length > 0) {
    query.set('search', params.search.trim());
  }
  query.set('page', String(params.page ?? 0));
  query.set('size', String(params.size ?? 20));

  return fetchJson<PagedResponse<ProductCatalogueItem>>(
    `${API_BASE}/catalogue/products?${query.toString()}`,
    signal
  );
}
