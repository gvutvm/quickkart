import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ProductCatalogueItem } from '../types/catalogue';
import type { CartItem, CartState } from '../types/cart';

const STORAGE_KEY = 'quickkart_cart_v1';

function loadInitialCart(defaultStoreId: number): CartState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { storeId: defaultStoreId, items: [] };
    const parsed = JSON.parse(raw) as CartState;
    if (typeof parsed.storeId === 'number' && Array.isArray(parsed.items)) {
      return parsed;
    }
  } catch {
    // Ignore corrupted storage
  }
  return { storeId: defaultStoreId, items: [] };
}

export function useCart(selectedStoreId: number) {
  const [cart, setCart] = useState<CartState>(() => loadInitialCart(selectedStoreId));

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota errors
    }
  }, [cart]);

  // Clear cart when selected store changes
  useEffect(() => {
    setCart((prev) => {
      if (prev.storeId === selectedStoreId) return prev;
      return { storeId: selectedStoreId, items: [] };
    });
  }, [selectedStoreId]);

  const addItem = useCallback((product: ProductCatalogueItem) => {
    setCart((prev) => {
      const existing = prev.items.find((i) => i.product.id === product.id);
      if (existing) {
        return {
          ...prev,
          items: prev.items.map((i) =>
            i.product.id === product.id ? { ...i, product, quantity: i.quantity + 1 } : i
          ),
        };
      }
      return { ...prev, items: [...prev.items, { product, quantity: 1 }] };
    });
  }, []);

  const updateQuantity = useCallback((productId: number, delta: number) => {
    setCart((prev) => ({
      ...prev,
      items: prev.items
        .map((i) => (i.product.id === productId ? { ...i, quantity: i.quantity + delta } : i))
        .filter((i) => i.quantity > 0),
    }));
  }, []);

  const removeItem = useCallback((productId: number) => {
    setCart((prev) => ({
      ...prev,
      items: prev.items.filter((i) => i.product.id !== productId),
    }));
  }, []);

  const clearCart = useCallback(() => {
    setCart((prev) => ({ ...prev, items: [] }));
  }, []);

  const itemCount = useMemo(
    () => cart.items.reduce((sum, item) => sum + item.quantity, 0),
    [cart.items]
  );

  const subtotalPaise = useMemo(
    () => cart.items.reduce((sum, item) => sum + item.product.sellingPricePaise * item.quantity, 0),
    [cart.items]
  );

  const getQuantity = useCallback(
    (productId: number): number => {
      const found: CartItem | undefined = cart.items.find((i) => i.product.id === productId);
      return found ? found.quantity : 0;
    },
    [cart.items]
  );

  return {
    items: cart.items,
    itemCount,
    subtotalPaise,
    addItem,
    updateQuantity,
    removeItem,
    clearCart,
    getQuantity,
  };
}
