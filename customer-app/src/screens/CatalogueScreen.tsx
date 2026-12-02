import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { browseProducts, getCategories } from '../api/customerApi';
import type { CartItem, Category, ProductCatalogueItem, Store } from '../types/customer';

interface CatalogueScreenProps {
  store: Store;
  cartItems: CartItem[];
  onAdd: (product: ProductCatalogueItem) => void;
  onUpdateQuantity: (productId: number, delta: number) => void;
  onOpenCart: () => void;
  onOpenProfile: () => void;
  onSwitchStore: () => void;
}

export function CatalogueScreen({
  store,
  cartItems,
  onAdd,
  onUpdateQuantity,
  onOpenCart,
  onOpenProfile,
  onSwitchStore,
}: CatalogueScreenProps) {
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  const [products, setProducts] = useState<ProductCatalogueItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getCategories().then(setCategories).catch(() => {});
  }, []);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await browseProducts(store.id, selectedCategoryId, search);
      setProducts(list);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load products');
    } finally {
      setLoading(false);
    }
  }, [store.id, selectedCategoryId, search]);

  useEffect(() => {
    void loadProducts();
  }, [loadProducts]);

  const totalCount = cartItems.reduce((sum, i) => sum + i.quantity, 0);
  const totalPaise = cartItems.reduce((sum, i) => sum + i.product.sellingPricePaise * i.quantity, 0);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.etaBadge}>DELIVERY IN 10 MINS</Text>
          <Text style={styles.storeTitle}>{store.name}</Text>
          <Pressable onPress={onSwitchStore}>
            <Text style={styles.switchLink}>Change location / Account</Text>
          </Pressable>
        </View>
        <Pressable style={styles.profileBtn} onPress={onOpenProfile}>
          <Text style={styles.profileBtnText}>Profile</Text>
        </Pressable>
        <Pressable style={styles.cartBtn} onPress={onOpenCart}>
          <Text style={styles.cartBtnText}>
            Cart ({totalCount}) · ₹{(totalPaise / 100).toFixed(0)}
          </Text>
        </Pressable>
      </View>

      <TextInput
        style={styles.search}
        placeholder="Search groceries, dairy, snacks..."
        value={search}
        onChangeText={setSearch}
      />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.catRow}>
        <Pressable
          style={[styles.catChip, selectedCategoryId === null && styles.catChipActive]}
          onPress={() => setSelectedCategoryId(null)}
        >
          <Text style={[styles.catText, selectedCategoryId === null && styles.catTextActive]}>All</Text>
        </Pressable>
        {categories.map((c) => (
          <Pressable
            key={c.id}
            style={[styles.catChip, selectedCategoryId === c.id && styles.catChipActive]}
            onPress={() => setSelectedCategoryId(c.id)}
          >
            <Text style={[styles.catText, selectedCategoryId === c.id && styles.catTextActive]}>
              {c.name}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      {error && <Text style={styles.error}>{error}</Text>}

      {loading ? (
        <ActivityIndicator style={{ marginTop: 32 }} />
      ) : (
        <FlatList
          data={products}
          keyExtractor={(item) => String(item.id)}
          ListEmptyComponent={<Text style={styles.empty}>No products found.</Text>}
          renderItem={({ item }) => {
            const qty = cartItems.find((c) => c.product.id === item.id)?.quantity ?? 0;
            return (
              <View style={styles.card}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.catLabel}>{item.categoryName}</Text>
                  <Text style={styles.prodName}>{item.name}</Text>
                  <Text style={styles.unit}>{item.unit}</Text>
                  <Text style={styles.price}>₹{(item.sellingPricePaise / 100).toFixed(0)}</Text>
                </View>

                {!item.inStock ? (
                  <Text style={styles.outOfStock}>Out of stock</Text>
                ) : qty > 0 ? (
                  <View style={styles.stepper}>
                    <Pressable onPress={() => onUpdateQuantity(item.id, -1)} style={styles.stepBtn}>
                      <Text style={styles.stepText}>-</Text>
                    </Pressable>
                    <Text style={styles.qtyText}>{qty}</Text>
                    <Pressable onPress={() => onUpdateQuantity(item.id, 1)} style={styles.stepBtn}>
                      <Text style={styles.stepText}>+</Text>
                    </Pressable>
                  </View>
                ) : (
                  <Pressable style={styles.addBtn} onPress={() => onAdd(item)}>
                    <Text style={styles.addBtnText}>Add</Text>
                  </Pressable>
                )}
              </View>
            );
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc', padding: 16, paddingTop: 44 },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 12, gap: 8, backgroundColor: '#F8CB46', padding: 12, borderRadius: 14 },
  etaBadge: { fontSize: 10, fontWeight: '900', color: '#0C831F', letterSpacing: 0.5 },
  storeTitle: { fontSize: 15, fontWeight: '900', color: '#000000' },
  switchLink: { fontSize: 12, color: '#1e293b', fontWeight: '700', marginTop: 2, textDecorationLine: 'underline' },
  profileBtn: { backgroundColor: '#1e293b', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8 },
  profileBtnText: { color: '#ffffff', fontWeight: '800', fontSize: 12 },
  cartBtn: { backgroundColor: '#0C831F', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 },
  cartBtnText: { color: '#ffffff', fontWeight: '800', fontSize: 12 },
  search: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 10, padding: 10, marginBottom: 10 },
  catRow: { maxHeight: 40, marginBottom: 12 },
  catChip: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 99, backgroundColor: '#fff', borderWidth: 1, borderColor: '#e2e8f0', marginRight: 8 },
  catChipActive: { backgroundColor: '#059669', borderColor: '#059669' },
  catText: { fontSize: 12, fontWeight: '600', color: '#334155' },
  catTextActive: { color: '#fff' },
  error: { backgroundColor: '#ffe4e6', color: '#9f1239', padding: 10, borderRadius: 8, marginBottom: 10 },
  empty: { textAlign: 'center', color: '#64748b', marginTop: 40 },
  card: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: 12, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: '#e2e8f0' },
  catLabel: { fontSize: 11, color: '#059669', fontWeight: '600' },
  prodName: { fontSize: 15, fontWeight: '700', color: '#0f172a', marginTop: 2 },
  unit: { fontSize: 12, color: '#64748b' },
  price: { fontSize: 15, fontWeight: '800', color: '#0f172a', marginTop: 4 },
  outOfStock: { fontSize: 12, color: '#be123c', fontWeight: '600' },
  addBtn: { borderWidth: 1, borderColor: '#059669', borderRadius: 8, paddingHorizontal: 14, paddingVertical: 6 },
  addBtnText: { color: '#059669', fontWeight: '700', fontSize: 13 },
  stepper: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#059669', borderRadius: 8 },
  stepBtn: { paddingHorizontal: 10, paddingVertical: 6 },
  stepText: { color: '#fff', fontWeight: '800', fontSize: 14 },
  qtyText: { color: '#fff', fontWeight: '700', fontSize: 13, paddingHorizontal: 4 },
});
