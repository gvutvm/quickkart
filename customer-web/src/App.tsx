import { useEffect, useState } from 'react';
import { browseProducts, getActiveStores, getCategories } from './api/catalogueApi';
import { CartDrawer } from './components/CartDrawer';
import { CheckoutView } from './components/CheckoutView';
import { ProductCard } from './components/ProductCard';
import { useCart } from './hooks/useCart';
import type { Category, ProductCatalogueItem, Store } from './types/catalogue';
import { formatPaiseToInr } from './utils/currency';

export default function App() {
  const [stores, setStores] = useState<Store[]>([]);
  const [selectedStoreId, setSelectedStoreId] = useState<number>(1);
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(null);
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  const [products, setProducts] = useState<ProductCatalogueItem[]>([]);
  const [totalElements, setTotalElements] = useState(0);
  const [loadingInit, setLoadingInit] = useState(true);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [cartOpen, setCartOpen] = useState(false);
  const [view, setView] = useState<'CATALOGUE' | 'CHECKOUT'>('CATALOGUE');

  const cart = useCart(selectedStoreId);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    const controller = new AbortController();
    setLoadingInit(true);
    Promise.all([
      getActiveStores(controller.signal),
      getCategories(controller.signal),
    ])
      .then(([storeList, categoryList]) => {
        setStores(storeList);
        if (storeList.length > 0) {
          setSelectedStoreId((prev) =>
            storeList.some((s) => s.id === prev) ? prev : storeList[0].id
          );
        }
        setCategories(categoryList);
        setError(null);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'Failed to load store catalogue');
      })
      .finally(() => {
        setLoadingInit(false);
      });

    return () => controller.abort();
  }, [reloadKey]);

  useEffect(() => {
    const controller = new AbortController();
    setLoadingProducts(true);
    setError(null);

    browseProducts(
      {
        storeId: selectedStoreId,
        categoryId: selectedCategoryId,
        search: debouncedSearch,
        page: 0,
        size: 40,
      },
      controller.signal
    )
      .then((res) => {
        setProducts(res.data);
        setTotalElements(res.pagination.totalElements);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'Failed to load products');
      })
      .finally(() => {
        setLoadingProducts(false);
      });

    return () => controller.abort();
  }, [selectedStoreId, selectedCategoryId, debouncedSearch, reloadKey]);

  const activeStore = stores.find((s) => s.id === selectedStoreId);

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex items-center justify-between gap-4">
            <div>
              <span className="text-xl font-extrabold tracking-tight text-emerald-600">
                QuickKart
              </span>
              {activeStore && (
                <p className="text-xs text-slate-500">
                  Delivering from <span className="font-medium text-slate-700">{activeStore.name}</span> ({activeStore.city})
                </p>
              )}
            </div>

            {stores.length > 0 && (
              <select
                aria-label="Select dark store"
                value={selectedStoreId}
                onChange={(e) => setSelectedStoreId(Number(e.target.value))}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 focus:border-emerald-500 focus:outline-none"
              >
                {stores.map((store) => (
                  <option key={store.id} value={store.id}>
                    {store.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="flex w-full items-center gap-3 sm:max-w-lg">
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search groceries, dairy, snacks..."
              className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="shrink-0 rounded-lg bg-emerald-600 px-3.5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700"
            >
              Cart ({cart.itemCount})
              {cart.itemCount > 0 ? ` · ${formatPaiseToInr(cart.subtotalPaise)}` : ''}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {view === 'CHECKOUT' ? (
          <CheckoutView
            storeId={selectedStoreId}
            storeName={activeStore?.name ?? 'QuickKart Store'}
            items={cart.items}
            onBackToCatalogue={() => setView('CATALOGUE')}
            onOrderSuccess={() => {
              cart.clearCart();
              setReloadKey((k) => k + 1);
            }}
          />
        ) : (
          <>
        <section aria-label="Categories" className="mb-6 flex gap-2 overflow-x-auto pb-2">
          <button
            type="button"
            onClick={() => setSelectedCategoryId(null)}
            className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-medium transition ${
              selectedCategoryId === null
                ? 'bg-emerald-600 text-white'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
            }`}
          >
            All Products
          </button>
          {categories.map((category) => (
            <button
              key={category.id}
              type="button"
              onClick={() => setSelectedCategoryId(category.id)}
              className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-medium transition ${
                selectedCategoryId === category.id
                  ? 'bg-emerald-600 text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
              }`}
            >
              {category.name}
            </button>
          ))}
        </section>

        {error && (
          <div className="mb-6 flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setReloadKey((k) => k + 1)}
              className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
            >
              Retry
            </button>
          </div>
        )}

        <div className="mb-4 flex items-center justify-between">
          <h1 className="text-lg font-bold text-slate-900">
            {selectedCategoryId === null
              ? 'Store Catalogue'
              : categories.find((c) => c.id === selectedCategoryId)?.name ?? 'Category'}
          </h1>
          {!loadingProducts && (
            <span className="text-xs font-medium text-slate-500">
              {totalElements} {totalElements === 1 ? 'item' : 'items'}
            </span>
          )}
        </div>

        {loadingInit || loadingProducts ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {Array.from({ length: 8 }).map((_, idx) => (
              <div
                key={idx}
                className="h-72 animate-pulse rounded-xl border border-slate-200 bg-white p-4"
              >
                <div className="mb-3 h-36 rounded-lg bg-slate-200" />
                <div className="h-3 w-1/3 rounded bg-slate-200" />
                <div className="mt-2 h-4 w-3/4 rounded bg-slate-200" />
                <div className="mt-8 h-5 w-1/2 rounded bg-slate-200" />
              </div>
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-12 text-center">
            <p className="text-base font-semibold text-slate-800">No products found</p>
            <p className="mt-1 text-sm text-slate-500">
              Try clearing your search or selecting another category.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {products.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                cartQuantity={cart.getQuantity(product.id)}
                onAdd={cart.addItem}
                onUpdateQuantity={cart.updateQuantity}
              />
            ))}
          </div>
        )}
          </>
        )}
      </main>

      <CartDrawer
        open={cartOpen}
        items={cart.items}
        subtotalPaise={cart.subtotalPaise}
        onClose={() => setCartOpen(false)}
        onUpdateQuantity={cart.updateQuantity}
        onRemoveItem={cart.removeItem}
        onProceedToCheckout={() => {
          setCartOpen(false);
          setView('CHECKOUT');
        }}
      />
    </div>
  );
}
