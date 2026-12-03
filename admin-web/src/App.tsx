import { useCallback, useEffect, useState } from 'react';
import {
  cancelOrder,
  createCategory,
  createCoupon,
  createProduct,
  createStore,
  deleteCoupon,
  deleteProduct,
  deleteStore,
  dismissLowStockAlert,
  getOverview,
  listCategories,
  listCoupons,
  listInventory,
  listLowStockAlerts,
  listOrders,
  listProducts,
  listStores,
  listUsers,
  loginAdmin,
  toggleCoupon,
  updateInventory,
  updateStoreStatus,
  updateUserStatus,
} from './api/adminApi';
import type {
  AdminCategory,
  AdminCoupon,
  AdminInventory,
  AdminOrder,
  AdminOverview,
  AdminProduct,
  AdminStore,
  AdminUser,
  LoginSession,
} from './types/admin';

const SESSION_KEY = 'quickkart_admin_session';
type Tab = 'ORDERS' | 'STORES' | 'CATALOGUE' | 'USERS' | 'COUPONS';

function formatInr(paise: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: paise % 100 === 0 ? 0 : 2,
  }).format(paise / 100);
}

export default function App() {
  const [session, setSession] = useState<LoginSession | null>(() => {
    try {
      const raw = window.localStorage.getItem(SESSION_KEY);
      return raw ? (JSON.parse(raw) as LoginSession) : null;
    } catch {
      return null;
    }
  });

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);

  const [tab, setTab] = useState<Tab>('ORDERS');
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [stores, setStores] = useState<AdminStore[]>([]);
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [inventory, setInventory] = useState<AdminInventory[]>([]);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [coupons, setCoupons] = useState<AdminCoupon[]>([]);
  const [alerts, setAlerts] = useState<{ id: number; storeId: number; message: string }[]>([]);
  const [error, setError] = useState<string | null>(null);

  const [orderStatusFilter, setOrderStatusFilter] = useState('');
  const [storeForm, setStoreForm] = useState({ name: '', code: '', addressLine: '', city: 'Bengaluru', pincode: '560034' });
  const [catForm, setCatForm] = useState({ name: '', slug: '' });
  const [prodForm, setProdForm] = useState({ sku: '', name: '', categoryId: 1, unit: '500 g', mrpPaise: 5000, sellingPricePaise: 4500 });
  const [couponForm, setCouponForm] = useState({ code: '', discountType: 'FIXED_AMOUNT' as 'PERCENTAGE' | 'FIXED_AMOUNT', discountValue: 2000, minOrderValuePaise: 10000 });

  const refreshAll = useCallback(async () => {
    if (!session) return;
    try {
      const [ov, ord, st, cat, prod, inv, usr, cpn, al] = await Promise.all([
        getOverview(session.accessToken),
        listOrders(session.accessToken, orderStatusFilter || undefined),
        listStores(session.accessToken),
        listCategories(session.accessToken),
        listProducts(session.accessToken),
        listInventory(session.accessToken),
        listUsers(session.accessToken),
        listCoupons(session.accessToken),
        listLowStockAlerts(session.accessToken),
      ]);
      setOverview(ov);
      setOrders(ord);
      setStores(st);
      setCategories(cat);
      setProducts(prod);
      setInventory(inv);
      setUsers(usr);
      setCoupons(cpn);
      setAlerts(al);
      setError(null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load admin data');
    }
  }, [session, orderStatusFilter]);

  useEffect(() => {
    if (!session) return;
    void refreshAll();
    const timer = window.setInterval(() => {
      void refreshAll();
    }, 5000);
    return () => window.clearInterval(timer);
  }, [session, refreshAll]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoggingIn(true);
    try {
      const res = await loginAdmin(identifier, password);
      if (!res.roles.includes('ROLE_ADMIN')) {
        throw new Error('This account does not have ROLE_ADMIN access.');
      }
      window.localStorage.setItem(SESSION_KEY, JSON.stringify(res));
      setSession(res);
    } catch (err: unknown) {
      setLoginError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoggingIn(false);
    }
  };

  if (!session) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100 p-4">
        <form onSubmit={handleLogin} className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h1 className="text-xl font-extrabold text-slate-900">QuickKart Admin</h1>
          <p className="mt-1 text-sm text-slate-500">Sign in with your platform administrator account.</p>
          {loginError && <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{loginError}</div>}
          <div className="mt-4 space-y-3">
            <input type="text" placeholder="Phone or Email" value={identifier} onChange={(e) => setIdentifier(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm" required />
            <input type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm" required />
            <button type="submit" disabled={loggingIn} className="w-full rounded-xl bg-emerald-600 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:bg-slate-300">
              {loggingIn ? 'Signing in...' : 'Sign In'}
            </button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div>
            <span className="text-lg font-extrabold text-emerald-600">QuickKart Admin</span>
            <p className="text-xs text-slate-500">{session.fullName}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {(['ORDERS', 'STORES', 'CATALOGUE', 'USERS', 'COUPONS'] as Tab[]).map((t) => (
              <button key={t} type="button" onClick={() => setTab(t)} className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${tab === t ? 'bg-emerald-600 text-white' : 'text-slate-700 hover:bg-slate-100'}`}>
                {t}
              </button>
            ))}
            <button type="button" onClick={() => { window.localStorage.removeItem(SESSION_KEY); setSession(null); }} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100">
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {overview && (
          <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-5">
            <div className="rounded-xl border border-slate-200 bg-white p-4"><p className="text-xs text-slate-500">Total Orders</p><p className="mt-1 text-xl font-extrabold">{overview.totalOrders}</p></div>
            <div className="rounded-xl border border-slate-200 bg-white p-4"><p className="text-xs text-slate-500">Active Stores</p><p className="mt-1 text-xl font-extrabold text-emerald-600">{overview.activeStores}</p></div>
            <div className="rounded-xl border border-slate-200 bg-white p-4"><p className="text-xs text-slate-500">Active Products</p><p className="mt-1 text-xl font-extrabold text-blue-600">{overview.activeProducts}</p></div>
            <div className="rounded-xl border border-slate-200 bg-white p-4"><p className="text-xs text-slate-500">Riders</p><p className="mt-1 text-xl font-extrabold text-indigo-600">{overview.totalRiders}</p></div>
            <div className="rounded-xl border border-slate-200 bg-white p-4"><p className="text-xs text-slate-500">Gross Revenue</p><p className="mt-1 text-xl font-extrabold text-slate-900">{formatInr(overview.grossRevenuePaise)}</p></div>
          </div>
        )}

        {error && <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</div>}

        {alerts.length > 0 && (
          <div className="mb-4 space-y-2">
            {alerts.map((a) => (
              <div key={a.id} className="flex items-center justify-between rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-sm text-amber-900">
                <span className="font-semibold">⚠ {a.message}</span>
                <button type="button" onClick={async () => { await dismissLowStockAlert(session.accessToken, a.id); await refreshAll(); }} className="rounded bg-amber-800 px-2.5 py-1 text-xs font-semibold text-white">Dismiss</button>
              </div>
            ))}
          </div>
        )}

        {tab === 'ORDERS' && (
          <section className="space-y-4">
            <div className="flex items-center gap-2">
              <select value={orderStatusFilter} onChange={(e) => setOrderStatusFilter(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm">
                <option value="">All Statuses</option>
                {['PLACED', 'ACCEPTED', 'PICKING', 'READY_FOR_PICKUP', 'PICKED_UP', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED', 'REJECTED'].map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
              <button type="button" onClick={() => void refreshAll()} className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white">Refresh</button>
            </div>
            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50 text-left text-xs font-semibold uppercase text-slate-500">
                  <tr><th className="px-4 py-3">SKU</th><th className="px-4 py-3">Product</th><th className="px-4 py-3">Unit</th><th className="px-4 py-3">Price</th><th className="px-4 py-3">Active</th><th className="px-4 py-3">Action</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {products.map((p) => (
                    <tr key={p.id}>
                      <td className="px-4 py-2.5 font-mono text-xs">{p.sku}</td>
                      <td className="px-4 py-2.5 font-medium">{p.name}</td>
                      <td className="px-4 py-2.5">{p.unit}</td>
                      <td className="px-4 py-2.5 font-semibold">{formatInr(p.sellingPricePaise)}</td>
                      <td className="px-4 py-2.5">{p.isActive ? 'Yes' : 'No'}</td>
                      <td className="px-4 py-2.5">
                        <button type="button" onClick={async () => { if (p.id) { await deleteProduct(session.accessToken, p.id); await refreshAll(); } }} className="rounded bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-rose-700">Delete</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50 text-left text-xs font-semibold uppercase text-slate-500">
                  <tr><th className="px-4 py-3">Order #</th><th className="px-4 py-3">Store</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Total</th><th className="px-4 py-3">Placed At</th><th className="px-4 py-3">Action</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {orders.map((o) => (
                    <tr key={o.id}>
                      <td className="px-4 py-3 font-semibold">{o.orderNumber}</td>
                      <td className="px-4 py-3">Store #{o.storeId}</td>
                      <td className="px-4 py-3"><span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold">{o.status}</span></td>
                      <td className="px-4 py-3 font-semibold">{formatInr(o.totalAmountPaise)}</td>
                      <td className="px-4 py-3 text-xs text-slate-500">{new Date(o.placedAt).toLocaleString()}</td>
                      <td className="px-4 py-3">
                        {!['DELIVERED', 'CANCELLED', 'REJECTED'].includes(o.status) && (
                          <button type="button" onClick={async () => { await cancelOrder(session.accessToken, o.id); await refreshAll(); }} className="rounded bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-rose-700">Cancel</button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {tab === 'STORES' && (
          <section className="space-y-6">
            <form onSubmit={async (e) => { e.preventDefault(); await createStore(session.accessToken, { ...storeForm, latitude: 12.9716, longitude: 77.5946, serviceRadiusMeters: 5000, status: 'ACTIVE' }); setStoreForm({ name: '', code: '', addressLine: '', city: '', pincode: '' }); await refreshAll(); }} className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-6">
              <input placeholder="Store Name" value={storeForm.name} onChange={(e) => setStoreForm({ ...storeForm, name: e.target.value })} className="rounded-lg border px-3 py-1.5 text-sm" required />
              <input placeholder="Code (STORE-003)" value={storeForm.code} onChange={(e) => setStoreForm({ ...storeForm, code: e.target.value })} className="rounded-lg border px-3 py-1.5 text-sm" required />
              <input placeholder="Address" value={storeForm.addressLine} onChange={(e) => setStoreForm({ ...storeForm, addressLine: e.target.value })} className="rounded-lg border px-3 py-1.5 text-sm" required />
              <input placeholder="City" value={storeForm.city} onChange={(e) => setStoreForm({ ...storeForm, city: e.target.value })} className="rounded-lg border px-3 py-1.5 text-sm" required />
              <input placeholder="Pincode" value={storeForm.pincode} onChange={(e) => setStoreForm({ ...storeForm, pincode: e.target.value })} className="rounded-lg border px-3 py-1.5 text-sm" required />
              <button type="submit" className="rounded-lg bg-emerald-600 px-4 py-1.5 text-sm font-semibold text-white">Add Store</button>
            </form>
            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50 text-left text-xs font-semibold uppercase text-slate-500">
                  <tr><th className="px-4 py-3">SKU</th><th className="px-4 py-3">Product</th><th className="px-4 py-3">Unit</th><th className="px-4 py-3">Price</th><th className="px-4 py-3">Active</th><th className="px-4 py-3">Action</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {products.map((p) => (
                    <tr key={p.id}>
                      <td className="px-4 py-2.5 font-mono text-xs">{p.sku}</td>
                      <td className="px-4 py-2.5 font-medium">{p.name}</td>
                      <td className="px-4 py-2.5">{p.unit}</td>
                      <td className="px-4 py-2.5 font-semibold">{formatInr(p.sellingPricePaise)}</td>
                      <td className="px-4 py-2.5">{p.isActive ? 'Yes' : 'No'}</td>
                      <td className="px-4 py-2.5">
                        <button type="button" onClick={async () => { if (p.id) { await deleteProduct(session.accessToken, p.id); await refreshAll(); } }} className="rounded bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-rose-700">Delete</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50 text-left text-xs font-semibold uppercase text-slate-500">
                  <tr><th className="px-4 py-3">Code</th><th className="px-4 py-3">Name</th><th className="px-4 py-3">City</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Action</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {stores.map((s) => (
                    <tr key={s.id}>
                      <td className="px-4 py-3 font-mono text-xs">{s.code}</td>
                      <td className="px-4 py-3 font-semibold">{s.name}</td>
                      <td className="px-4 py-3">{s.city} ({s.pincode})</td>
                      <td className="px-4 py-3">{s.status}</td>
                      <td className="flex gap-2 px-4 py-3">
                        <button type="button" onClick={async () => { if (s.id) { await updateStoreStatus(session.accessToken, s.id, s.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE'); await refreshAll(); } }} className="rounded border px-2.5 py-1 text-xs font-semibold">
                          {s.status === 'ACTIVE' ? 'Set Inactive' : 'Set Active'}
                        </button>
                        <button type="button" onClick={async () => { if (s.id) { await deleteStore(session.accessToken, s.id, true); await refreshAll(); } }} className="rounded bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-rose-700">Delete Permanently</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {tab === 'CATALOGUE' && (
          <section className="space-y-6">
            <div className="grid gap-4 lg:grid-cols-2">
              <form onSubmit={async (e) => { e.preventDefault(); await createCategory(session.accessToken, { ...catForm, displayOrder: categories.length + 1, isActive: true }); setCatForm({ name: '', slug: '' }); await refreshAll(); }} className="flex gap-2 rounded-xl border border-slate-200 bg-white p-4">
                <input placeholder="Category Name" value={catForm.name} onChange={(e) => setCatForm({ ...catForm, name: e.target.value })} className="flex-1 rounded-lg border px-3 py-1.5 text-sm" required />
                <input placeholder="Slug" value={catForm.slug} onChange={(e) => setCatForm({ ...catForm, slug: e.target.value })} className="flex-1 rounded-lg border px-3 py-1.5 text-sm" required />
                <button type="submit" className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white">Add Category</button>
              </form>
              <form onSubmit={async (e) => { e.preventDefault(); await createProduct(session.accessToken, { ...prodForm, taxRatePercent: 5, isActive: true }); setProdForm({ sku: '', name: '', categoryId: categories[0]?.id ?? 1, unit: '500 g', mrpPaise: 5000, sellingPricePaise: 4500 }); await refreshAll(); }} className="flex flex-wrap gap-2 rounded-xl border border-slate-200 bg-white p-4">
                <input placeholder="SKU" value={prodForm.sku} onChange={(e) => setProdForm({ ...prodForm, sku: e.target.value })} className="w-28 rounded-lg border px-2 py-1.5 text-sm" required />
                <input placeholder="Product Name" value={prodForm.name} onChange={(e) => setProdForm({ ...prodForm, name: e.target.value })} className="min-w-36 flex-1 rounded-lg border px-2 py-1.5 text-sm" required />
                <input placeholder="Unit (500 g)" value={prodForm.unit} onChange={(e) => setProdForm({ ...prodForm, unit: e.target.value })} className="w-24 rounded-lg border px-2 py-1.5 text-sm" required />
                <input type="number" placeholder="MRP (₹)" value={prodForm.mrpPaise / 100} onChange={(e) => setProdForm({ ...prodForm, mrpPaise: Math.round(Number(e.target.value) * 100) })} className="w-24 rounded-lg border px-2 py-1.5 text-sm" required />
                <input type="number" placeholder="Price (₹)" value={prodForm.sellingPricePaise / 100} onChange={(e) => setProdForm({ ...prodForm, sellingPricePaise: Math.round(Number(e.target.value) * 100) })} className="w-24 rounded-lg border px-2 py-1.5 text-sm" required />
                <button type="submit" className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white">Add Product</button>
              </form>
            </div>
            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50 text-left text-xs font-semibold uppercase text-slate-500">
                  <tr><th className="px-4 py-3">SKU</th><th className="px-4 py-3">Product</th><th className="px-4 py-3">Unit</th><th className="px-4 py-3">Price</th><th className="px-4 py-3">Active</th><th className="px-4 py-3">Action</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {products.map((p) => (
                    <tr key={p.id}>
                      <td className="px-4 py-2.5 font-mono text-xs">{p.sku}</td>
                      <td className="px-4 py-2.5 font-medium">{p.name}</td>
                      <td className="px-4 py-2.5">{p.unit}</td>
                      <td className="px-4 py-2.5 font-semibold">{formatInr(p.sellingPricePaise)}</td>
                      <td className="px-4 py-2.5">{p.isActive ? 'Yes' : 'No'}</td>
                      <td className="px-4 py-2.5">
                        <button type="button" onClick={async () => { if (p.id) { await deleteProduct(session.accessToken, p.id); await refreshAll(); } }} className="rounded bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-rose-700">Delete</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50 text-left text-xs font-semibold uppercase text-slate-500">
                  <tr><th className="px-4 py-3">Store</th><th className="px-4 py-3">Product</th><th className="px-4 py-3">On Hand</th><th className="px-4 py-3">Reserved</th><th className="px-4 py-3">Action</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {inventory.slice(0, 20).map((inv) => (
                    <tr key={inv.id}>
                      <td className="px-4 py-2.5">Store #{inv.storeId}</td>
                      <td className="px-4 py-2.5 font-medium">{inv.productName}</td>
                      <td className="px-4 py-2.5">
                        {inv.onHandQuantity}
                        {inv.onHandQuantity - inv.reservedQuantity <= inv.reorderThreshold && (
                          <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">
                            Only {Math.max(0, inv.onHandQuantity - inv.reservedQuantity)} left
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-2.5">{inv.reservedQuantity}</td>
                      <td className="px-4 py-2.5">
                        <button type="button" onClick={async () => { await updateInventory(session.accessToken, inv.storeId, inv.productId, inv.onHandQuantity + 10, inv.reorderThreshold); await refreshAll(); }} className="rounded bg-slate-800 px-2.5 py-1 text-xs font-semibold text-white">+10 Stock</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {tab === 'USERS' && (
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase text-slate-500">
                <tr><th className="px-4 py-3">Name</th><th className="px-4 py-3">Phone</th><th className="px-4 py-3">Email</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Action</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="px-4 py-3 font-semibold">{u.fullName}</td>
                    <td className="px-4 py-3">{u.phoneNumber}</td>
                    <td className="px-4 py-3 text-slate-500">{u.email ?? '-'}</td>
                    <td className="px-4 py-3">{u.status}</td>
                    <td className="px-4 py-3">
                      <button type="button" onClick={async () => { await updateUserStatus(session.accessToken, u.id, u.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE'); await refreshAll(); }} className="rounded border px-2.5 py-1 text-xs font-semibold">
                        Toggle Status
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'COUPONS' && (
          <section className="space-y-4">
            <form onSubmit={async (e) => { e.preventDefault(); await createCoupon(session.accessToken, { ...couponForm, maxDiscountPaise: couponForm.discountValue, isActive: true }); setCouponForm({ code: '', discountType: 'FIXED_AMOUNT', discountValue: 2000, minOrderValuePaise: 10000 }); await refreshAll(); }} className="flex flex-wrap gap-2 rounded-xl border border-slate-200 bg-white p-4">
              <input placeholder="Coupon Code" value={couponForm.code} onChange={(e) => setCouponForm({ ...couponForm, code: e.target.value.toUpperCase() })} className="rounded-lg border px-3 py-1.5 text-sm" required />
              <select value={couponForm.discountType} onChange={(e) => setCouponForm({ ...couponForm, discountType: e.target.value as 'FIXED_AMOUNT' | 'PERCENTAGE' })} className="rounded-lg border px-3 py-1.5 text-sm">
                <option value="FIXED_AMOUNT">Fixed (paise)</option>
                <option value="PERCENTAGE">Percentage (%)</option>
              </select>
              <input type="number" placeholder="Value" value={couponForm.discountValue} onChange={(e) => setCouponForm({ ...couponForm, discountValue: Number(e.target.value) })} className="w-28 rounded-lg border px-3 py-1.5 text-sm" required />
              <input type="number" placeholder="Min Order (paise)" value={couponForm.minOrderValuePaise} onChange={(e) => setCouponForm({ ...couponForm, minOrderValuePaise: Number(e.target.value) })} className="w-32 rounded-lg border px-3 py-1.5 text-sm" required />
              <button type="submit" className="rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white">Create Coupon</button>
            </form>
            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50 text-left text-xs font-semibold uppercase text-slate-500">
                  <tr><th className="px-4 py-3">Code</th><th className="px-4 py-3">Type</th><th className="px-4 py-3">Value</th><th className="px-4 py-3">Min Order</th><th className="px-4 py-3">Active</th><th className="px-4 py-3">Actions</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {coupons.map((c) => (
                    <tr key={c.id}>
                      <td className="px-4 py-3 font-mono font-bold">{c.code}</td>
                      <td className="px-4 py-3">{c.discountType}</td>
                      <td className="px-4 py-3">{c.discountType === 'PERCENTAGE' ? `${c.discountValue}%` : formatInr(c.discountValue)}</td>
                      <td className="px-4 py-3">{formatInr(c.minOrderValuePaise)}</td>
                      <td className="px-4 py-3">{c.isActive ? 'Yes' : 'No'}</td>
                      <td className="flex gap-2 px-4 py-3">
                        <button type="button" onClick={async () => { if (c.id) { await toggleCoupon(session.accessToken, c.id, !c.isActive); await refreshAll(); } }} className="rounded border px-2.5 py-1 text-xs font-semibold">Toggle</button>
                        <button type="button" onClick={async () => { if (c.id) { await deleteCoupon(session.accessToken, c.id); await refreshAll(); } }} className="rounded bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white">Delete</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
