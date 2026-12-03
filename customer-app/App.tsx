import React, { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { CartCheckoutScreen } from './src/screens/CartCheckoutScreen';
import { getOrder } from './src/api/customerApi';
import { CatalogueScreen } from './src/screens/CatalogueScreen';
import { LoginStoreScreen } from './src/screens/LoginStoreScreen';
import { OrderTrackingScreen } from './src/screens/OrderTrackingScreen';
import { ProfileScreen } from './src/screens/ProfileScreen';
import type {
  CartItem,
  CustomerSession,
  OrderConfirmation,
  ProductCatalogueItem,
  Store,
} from './src/types/customer';

const SESSION_KEY = 'quickkart_customer_session';

type Screen = 'LOGIN_STORE' | 'CATALOGUE' | 'CART_CHECKOUT' | 'ORDER_TRACKING' | 'PROFILE';

export default function App() {
  const [session, setSession] = useState<CustomerSession | null>(null);
  const [screen, setScreen] = useState<Screen>('LOGIN_STORE');
  const [selectedStore, setSelectedStore] = useState<Store>({
    id: 1,
    name: 'QuickKart Koramangala Dark Store',
    code: 'STORE-BLR-001',
    addressLine: '80 Feet Road, 4th Block, Koramangala',
    city: 'Bengaluru',
    pincode: '560034',
    serviceRadiusMeters: 5000,
    status: 'ACTIVE',
  });
  const [cart, setCart] = useState<CartItem[]>([]);
  const [activeOrder, setActiveOrder] = useState<OrderConfirmation | null>(null);

  useEffect(() => {
    AsyncStorage.getItem(SESSION_KEY)
      .then((raw) => {
        if (raw) setSession(JSON.parse(raw) as CustomerSession);
      })
      .catch(() => {});
  }, []);

  const handleAdd = (product: ProductCatalogueItem) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.product.id === product.id);
      if (existing) {
        return prev.map((i) =>
          i.product.id === product.id ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
  };

  const handleUpdateQuantity = (productId: number, delta: number) => {
    setCart((prev) =>
      prev
        .map((i) => (i.product.id === productId ? { ...i, quantity: i.quantity + delta } : i))
        .filter((i) => i.quantity > 0)
    );
  };

  if (screen === 'LOGIN_STORE') {
    return (
      <LoginStoreScreen
        onStoreAssigned={(store) => {
          if (store.id !== selectedStore.id) setCart([]);
          setSelectedStore(store);
        }}
        onLoginSuccess={async (nextSession) => {
          setSession(nextSession);
          await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(nextSession)).catch(() => {});
          setScreen('CATALOGUE');
        }}
      />
    );
  }

  if (screen === 'PROFILE') {
    return (
      <ProfileScreen
        token={session?.accessToken ?? null}
        onBack={() => setScreen('CATALOGUE')}
        onSelectOrder={async (orderId) => {
          const order = await getOrder(orderId, session?.accessToken ?? null);
          setActiveOrder(order);
          setScreen('ORDER_TRACKING');
        }}
      />
    );
  }

  if (screen === 'CART_CHECKOUT') {
    return (
      <CartCheckoutScreen
        storeId={selectedStore.id}
        token={session?.accessToken ?? null}
        items={cart}
        onBack={() => setScreen('CATALOGUE')}
        onOrderPlaced={(order) => {
          setCart([]);
          setActiveOrder(order);
          setScreen('ORDER_TRACKING');
        }}
      />
    );
  }

  if (screen === 'ORDER_TRACKING' && activeOrder) {
    return (
      <OrderTrackingScreen
        initialOrder={activeOrder}
        token={session?.accessToken ?? null}
        onContinueShopping={() => {
          setScreen('CATALOGUE');
        }}
      />
    );
  }

  return (
    <CatalogueScreen
      store={selectedStore}
      cartItems={cart}
      onAdd={handleAdd}
      onUpdateQuantity={handleUpdateQuantity}
      onOpenCart={() => setScreen('CART_CHECKOUT')}
      onOpenProfile={() => setScreen('PROFILE')}
      onSwitchStore={() => setScreen('LOGIN_STORE')}
    />
  );
}
