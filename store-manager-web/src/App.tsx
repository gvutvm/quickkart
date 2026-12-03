
import { useCallback, useEffect, useMemo, useState } from 'react';
import { storeApi, type LoginResponse, type StoreOrder, type StoreOverview, type StoreInventoryItem } from './api';

type Tab = 'OVERVIEW' | 'ORDERS' | 'INVENTORY';
type Status = 'PLACED' | 'ACCEPTED' | 'PICKING' | 'READY_FOR_PICKUP' | 'PICKED_UP' | 'REJECTED' | 'CANCELLED';

type Item = {
  id: number;
  name: string;
  sku: string;
  unit: string;
  quantity: number;
  picked: boolean;
};

type Order = {
  id: number;
  number: string;
  customer: string;
  phone: string;
  address: string;
  placed: string;
  total: number;
  status: Status;
  token: string;
  items: Item[];
};

type Inventory = {
  id: number;
  sku: string;
  name: string;
  unit: string;
  onHand: number;
  reserved: number;
  available: number;
  threshold: number;
  lowStock: boolean;
};

const money = (paise: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(paise / 100);

const formatDate = (value: string) => {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      });
};

const statusStyle: Record<Status, string> = {
  PLACED: 'bg-amber-50 text-amber-700 ring-amber-200',
  ACCEPTED: 'bg-blue-50 text-blue-700 ring-blue-200',
  PICKING: 'bg-violet-50 text-violet-700 ring-violet-200',
  READY_FOR_PICKUP: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  PICKED_UP: 'bg-slate-100 text-slate-700 ring-slate-200',
  REJECTED: 'bg-rose-50 text-rose-700 ring-rose-200',
  CANCELLED: 'bg-slate-100 text-slate-600 ring-slate-200',
};

const toOrder = (o: StoreOrder): Order => ({
  id: o.id,
  number: o.orderNumber,
  customer: o.deliveryRecipientName || 'Customer',
  phone: o.deliveryRecipientPhone || '—',
  address: [o.deliveryAddressLine, o.deliveryPincode].filter(Boolean).join(', '),
  placed: formatDate(o.placedAt),
  total: o.totalAmountPaise,
  status: o.status as Status,
  token: o.pickupToken || '',
  items: (o.items || []).map(i => ({
    id: i.id,
    name: i.productName,
    sku: i.sku,
    unit: i.unit,
    quantity: i.quantity,
    picked: i.isPicked,
  })),
});

const toInventory = (i: StoreInventoryItem): Inventory => ({
  id: i.productId,
  sku: i.sku,
  name: i.name,
  unit: i.unit,
  onHand: i.onHandQuantity,
  reserved: i.reservedQuantity,
  available: i.availableQuantity,
  threshold: i.reorderThreshold,
  lowStock: i.lowStock,
});

const storeName = (storeId: number | null, fallbackName?: string) =>
  storeId === 1
    ? 'Koramangala Dark Store'
    : storeId === 2
      ? 'Indiranagar Dark Store'
      : fallbackName?.replace(/ Manager$/, '') || `Store #${storeId ?? '-'}`;

export default function App() {
  const [session, setSession] = useState<LoginResponse | null>(null);
  const [identifier, setIdentifier] = useState('+919000000002');
  const [password, setPassword] = useState('');
  const [tab, setTab] = useState<Tab>('OVERVIEW');
  const [orders, setOrders] = useState<Order[]>([]);
  const [inventory, setInventory] = useState<Inventory[]>([]);
  const [overview, setOverview] = useState<StoreOverview>({
    placedCount: 0,
    acceptedCount: 0,
    pickingCount: 0,
    readyForPickupCount: 0,
  });
  const [filter, setFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [tokens, setTokens] = useState<Record<number, string>>({});
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState<number | null>(null);

  const token = session?.accessToken;

  const loadDashboard = useCallback(async (authToken: string) => {
    const [overviewData, orderData, inventoryData] = await Promise.all([
      storeApi.getOverview(authToken),
      storeApi.getOrders(authToken),
      storeApi.getInventory(authToken),
    ]);

    setOverview(overviewData);
    setOrders((orderData || []).map(toOrder));
    setInventory((inventoryData || []).map(toInventory));
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('quickkart_store_manager_session');
    setSession(null);
    setOrders([]);
    setInventory([]);
    setPassword('');
    setError('');
    setNotice('You have been logged out.');
  }, []);

  useEffect(() => {
    const saved = localStorage.getItem('quickkart_store_manager_session');
    if (!saved) return;

    try {
      const parsed = JSON.parse(saved) as LoginResponse;
      if (parsed.accessToken) setSession(parsed);
    } catch {
      localStorage.removeItem('quickkart_store_manager_session');
    }
  }, []);

  useEffect(() => {
    if (!token) return;

    let active = true;
    setLoading(true);
    setError('');

    Promise.all([
      storeApi.getOverview(token),
      storeApi.getOrders(token),
      storeApi.getInventory(token),
    ])
      .then(([overviewData, orderData, inventoryData]) => {
        if (!active) return;
        setOverview(overviewData);
        setOrders((orderData || []).map(toOrder));
        setInventory((inventoryData || []).map(toInventory));
      })
      .catch(err => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Could not load dashboard.');
        if (/401|403|unauthorized|forbidden/i.test(String(err))) logout();
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [token, logout]);

  const login = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError('');
    setNotice('');

    try {
      const result = await storeApi.login(identifier.trim(), password);
      if (!result.accessToken) throw new Error('Login response did not contain an access token.');
      if (result.storeId == null) throw new Error('This account is not assigned to a store.');

      localStorage.setItem('quickkart_store_manager_session', JSON.stringify(result));
      setSession(result);
      setPassword('');
      setNotice(`Welcome, ${result.fullName}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed.');
    } finally {
      setLoading(false);
    }
  };

  const refresh = async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      await loadDashboard(token);
      setNotice('Dashboard data refreshed.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Refresh failed.');
    } finally {
      setLoading(false);
    }
  };

  const runAction = async (
    orderId: number,
    successMessage: string,
    operation: () => Promise<unknown>,
  ) => {
    if (!token) return;
    setBusy(orderId);
    setError('');
    setNotice('');

    try {
      await operation();
      await loadDashboard(token);
      setNotice(successMessage);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The action failed.');
    } finally {
      setBusy(null);
    }
  };

  const visibleOrders = useMemo(() => orders.filter(o =>
    (filter === 'ALL' || o.status === filter) &&
    `${o.number} ${o.customer} ${o.phone}`.toLowerCase().includes(search.toLowerCase())
  ), [orders, filter, search]);

  const nav = [
    { id: 'OVERVIEW', label: 'Overview', icon: '▦' },
    { id: 'ORDERS', label: 'Orders', icon: '▤' },
    { id: 'INVENTORY', label: 'Inventory', icon: '▥' },
  ] as const;

  if (!session) {
    return (
      <div className="grid min-h-screen place-items-center bg-slate-100 p-5">
        <form onSubmit={login} className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 shadow-xl">
          <div className="mb-7 flex items-center gap-3">
            <div className="grid h-12 w-12 place-items-center rounded-xl bg-emerald-500 text-2xl font-black text-white">Q</div>
            <div>
              <div className="text-2xl font-extrabold">QuickKart</div>
              <div className="text-xs font-semibold tracking-widest text-slate-400">STORE OPERATIONS</div>
            </div>
          </div>
          <h1 className="text-2xl font-extrabold">Manager login</h1>
          <p className="mt-2 text-sm text-slate-500">Sign in to manage your store operations.</p>

          {error && <div className="mt-5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}

          <label className="mt-6 block text-sm font-semibold text-slate-700">Phone number or email</label>
          <input
            value={identifier}
            onChange={e => setIdentifier(e.target.value)}
            required
            autoComplete="username"
            className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-emerald-500"
            placeholder="Phone or email"
          />

          <label className="mt-4 block text-sm font-semibold text-slate-700">Password</label>
          <input
            type="password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            required
            autoComplete="current-password"
            className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-emerald-500"
            placeholder="Enter your password"
          />

          <button disabled={loading} className="mt-6 w-full rounded-xl bg-emerald-600 px-4 py-3 font-bold text-white hover:bg-emerald-700 disabled:opacity-50">
            {loading ? 'Signing in…' : 'Sign in'}
          </button>
          <p className="mt-5 text-center text-xs text-slate-400">QuickKart Store Manager Portal</p>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <aside
        style={{ backgroundColor: '#0f172a', color: '#ffffff' }}
        className="fixed inset-y-0 left-0 z-20 hidden w-64 flex-col bg-slate-950 text-white lg:flex"
      >
        <div className="flex h-20 items-center gap-3 border-b border-white/10 px-6">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-500 text-xl font-black">Q</div>
          <div>
            <div className="text-lg font-extrabold tracking-tight">QuickKart</div>
            <div className="text-xs text-slate-400">STORE OPERATIONS</div>
          </div>
        </div>
        <div className="px-4 pt-7 text-[10px] font-bold uppercase tracking-[.2em] text-slate-500">Workspace</div>
        <nav className="mt-3 space-y-1 px-3">
          {nav.map(item => (
            <button key={item.id} onClick={() => setTab(item.id)} className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-semibold transition ${tab === item.id ? 'bg-emerald-500 text-white shadow-lg' : 'text-slate-400 hover:bg-white/5 hover:text-white'}`}>
              <span className="text-lg">{item.icon}</span>{item.label}
            </button>
          ))}
        </nav>
        <div className="mt-auto border-t border-white/10 p-4">
          <div className="rounded-xl bg-white/5 p-3">
            <div className="text-xs font-semibold text-white">{storeName(session.storeId)}</div>
            <div className="mt-1 text-[11px] text-slate-400">Store #{session.storeId}</div>
            <div className="mt-3 flex items-center gap-2 text-[11px] text-emerald-400">
              <span className="h-2 w-2 rounded-full bg-emerald-400" /> Connected
            </div>
          </div>
        </div>
      </aside>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/95 backdrop-blur">
          <div className="flex min-h-20 flex-wrap items-center justify-between gap-3 px-5 py-3 sm:px-8">
            <div>
              <div className="text-xs font-medium text-slate-400">QuickKart / Store Operations</div>
              <h1 className="mt-1 text-xl font-extrabold">{nav.find(n => n.id === tab)?.label}</h1>
            </div>
            <div className="flex items-center gap-3">
              <div className="hidden text-right sm:block">
                <div className="text-sm font-bold">{session.fullName}</div>
                <div className="text-xs text-slate-500">{storeName(session.storeId)} · #{session.storeId}</div>
              </div>
              <button onClick={refresh} disabled={loading} title="Refresh dashboard" className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50">
                ↻
              </button>
              <button onClick={logout} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50">
                Logout
              </button>
              <div className="grid h-10 w-10 place-items-center rounded-full bg-emerald-100 font-bold text-emerald-800">SM</div>
            </div>
          </div>
          <div className="flex gap-2 overflow-x-auto border-t border-slate-100 px-5 py-2 lg:hidden">
            {nav.map(item => (
              <button key={item.id} onClick={() => setTab(item.id)} className={`whitespace-nowrap rounded-lg px-3 py-2 text-sm font-semibold ${tab === item.id ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600'}`}>
                {item.label}
              </button>
            ))}
          </div>
        </header>

        <main className="mx-auto max-w-7xl space-y-6 p-5 sm:p-8">
          {notice && (
            <div className="flex items-start justify-between gap-3 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-800">
              <span>{notice}</span>
              <button onClick={() => setNotice('')} className="font-bold">×</button>
            </div>
          )}
          {error && (
            <div className="flex items-start justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
              <span>{error}</span>
              <button onClick={() => setError('')} className="font-bold">×</button>
            </div>
          )}

          {loading && <div className="rounded-xl bg-white px-4 py-3 text-sm text-slate-500 shadow-sm">Loading data from QuickKart backend…</div>}

          {tab === 'OVERVIEW' && <>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-sm text-slate-500">{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>
                <h2 className="mt-1 text-2xl font-extrabold">Good evening, {session.fullName.split(' ')[0]}</h2>
                <p className="mt-1 text-sm text-slate-500">Here's what's happening at your store today.</p>
              </div>
              <button onClick={() => setTab('ORDERS')} className="rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-emerald-700">View orders →</button>
            </div>

            <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {[
                { label: 'New orders', value: overview.placedCount, note: 'Awaiting action', color: 'text-amber-600', icon: '＋' },
                { label: 'Accepted', value: overview.acceptedCount, note: 'Ready to be picked', color: 'text-blue-600', icon: '✓' },
                { label: 'Being picked', value: overview.pickingCount, note: 'In fulfilment', color: 'text-violet-600', icon: '▣' },
                { label: 'Ready for pickup', value: overview.readyForPickupCount, note: 'Awaiting delivery partner', color: 'text-emerald-600', icon: '↗' },
              ].map(card => (
                <div key={card.label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-slate-500">{card.label}</span>
                    <span className={`text-xl ${card.color}`}>{card.icon}</span>
                  </div>
                  <div className={`mt-3 text-3xl font-extrabold ${card.color}`}>{card.value}</div>
                  <div className="mt-1 text-xs text-slate-400">{card.note}</div>
                </div>
              ))}
            </section>

            <section className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <div><h3 className="font-extrabold">Recent orders</h3><p className="mt-1 text-xs text-slate-500">Latest activity from your store</p></div>
                  <button onClick={() => setTab('ORDERS')} className="text-xs font-bold text-emerald-700">View all</button>
                </div>
                <div className="mt-4 divide-y divide-slate-100">
                  {orders.slice(0, 4).map(order => (
                    <div key={order.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                      <div><div className="text-sm font-bold">{order.number}</div><div className="mt-1 text-xs text-slate-500">{order.customer} · {order.placed}</div></div>
                      <div className="flex items-center gap-3">
                        <span className="text-sm font-bold">{money(order.total)}</span>
                        <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ring-1 ${statusStyle[order.status] || statusStyle.CANCELLED}`}>{order.status.replace(/_/g, ' ')}</span>
                      </div>
                    </div>
                  ))}
                  {orders.length === 0 && <p className="py-6 text-sm text-slate-400">No orders found for this store.</p>}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <h3 className="font-extrabold">Inventory alerts</h3>
                <p className="mt-1 text-xs text-slate-500">Products that need attention</p>
                <div className="mt-4 space-y-3">
                  {inventory.filter(i => i.lowStock).slice(0, 6).map(item => (
                    <div key={item.id} className="flex items-center justify-between rounded-xl bg-amber-50 p-3">
                      <div><div className="text-sm font-bold">{item.name}</div><div className="text-xs text-slate-500">{item.sku}</div></div>
                      <span className="text-sm font-extrabold text-amber-700">{item.available} left</span>
                    </div>
                  ))}
                  {!inventory.some(i => i.lowStock) && <p className="py-4 text-sm text-slate-400">No low-stock alerts.</p>}
                  <button onClick={() => setTab('INVENTORY')} className="w-full rounded-xl border border-slate-200 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50">View inventory</button>
                </div>
              </div>
            </section>
          </>}

          {tab === 'ORDERS' && <>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div><h2 className="text-2xl font-extrabold">Order management</h2><p className="mt-1 text-sm text-slate-500">Review orders and move them through fulfilment.</p></div>
              <div className="text-xs text-slate-500">{visibleOrders.length} orders shown</div>
            </div>

            <div className="flex flex-wrap gap-2">
              <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search order or customer..." className="min-w-52 flex-1 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none focus:border-emerald-500" />
              <select value={filter} onChange={e => setFilter(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm">
                <option value="ALL">All statuses</option>
                {['PLACED', 'ACCEPTED', 'PICKING', 'READY_FOR_PICKUP', 'PICKED_UP', 'REJECTED', 'CANCELLED'].map(s => <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>)}
              </select>
            </div>

            <div className="space-y-4">
              {visibleOrders.map(order => {
                const allPicked = order.items.length > 0 && order.items.every(i => i.picked);
                const isBusy = busy === order.id;

                return (
                  <article key={order.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-extrabold">{order.number}</h3>
                          <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ring-1 ${statusStyle[order.status] || statusStyle.CANCELLED}`}>{order.status.replace(/_/g, ' ')}</span>
                        </div>
                        <p className="mt-2 text-sm font-semibold">{order.customer} <span className="font-normal text-slate-500">· {order.phone}</span></p>
                        <p className="mt-1 text-xs text-slate-500">{order.address} · Placed at {order.placed}</p>
                      </div>
                      <div className="text-lg font-extrabold">{money(order.total)}</div>
                    </div>

                    <div className="mt-4 space-y-2">
                      {order.items.map(item => (
                        <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2.5">
                          <div>
                            <div className="text-sm font-semibold">{item.name} <span className="font-normal text-slate-500">({item.unit}) × {item.quantity}</span></div>
                            <div className="text-[10px] text-slate-400">{item.sku}</div>
                          </div>
                          {order.status === 'PICKING' ? (
                            <button
                              disabled={item.picked || isBusy}
                              onClick={() => runAction(order.id, `${item.name} marked as picked.`, () => storeApi.pickItem(token!, order.id, item.id))}
                              className={`rounded-lg px-3 py-1.5 text-xs font-bold ${item.picked ? 'bg-emerald-100 text-emerald-900' : 'bg-indigo-700 text-white hover:bg-indigo-800 disabled:opacity-50'}`}
                            >
                              {item.picked ? '✓ Picked' : 'Mark picked'}
                            </button>
                          ) : (
                            <span className="text-xs text-slate-500">{item.picked ? '✓ Picked' : 'Not picked'}</span>
                          )}
                        </div>
                      ))}
                      {order.items.length === 0 && <p className="text-sm text-slate-400">No order items returned.</p>}
                    </div>

                    <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
                      {order.status === 'PLACED' && <>
                        <button disabled={isBusy} onClick={() => runAction(order.id, `${order.number} accepted.`, () => storeApi.acceptOrder(token!, order.id))} className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50">{isBusy ? 'Please wait…' : 'Accept order'}</button>
                        <button disabled={isBusy} onClick={() => {
                          const reason = window.prompt('Reason for rejecting this order:', 'Unable to fulfil order');
                          if (reason?.trim()) void runAction(order.id, `${order.number} rejected.`, () => storeApi.rejectOrder(token!, order.id, reason.trim()));
                        }} className="rounded-lg border border-rose-200 px-4 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50 disabled:opacity-50">Reject</button>
                      </>}

                      {order.status === 'ACCEPTED' && (
                        <button disabled={isBusy} onClick={() => runAction(order.id, `Picking started for ${order.number}.`, () => storeApi.startPicking(token!, order.id))} className="rounded-lg bg-indigo-700 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-800 disabled:opacity-50">{isBusy ? 'Please wait…' : 'Start picking'}</button>
                      )}

                      {order.status === 'PICKING' && (
                        <button disabled={!allPicked || isBusy} onClick={() => runAction(order.id, `${order.number} packed and ready for pickup.`, () => storeApi.packOrder(token!, order.id))} className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-800">{isBusy ? 'Please wait…' : 'Complete picking & pack'}</button>
                      )}

                      {order.status === 'READY_FOR_PICKUP' && <>
                        <span className="rounded-lg bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-900">Pickup token: {order.token || 'Not provided'}</span>
                        <input value={tokens[order.id] ?? ''} onChange={e => setTokens(t => ({ ...t, [order.id]: e.target.value }))} placeholder="Enter token" className="w-28 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900" />
                        <button disabled={isBusy || !tokens[order.id]?.trim()} onClick={() => runAction(order.id, `${order.number} handed over to delivery partner.`, () => storeApi.handoverOrder(token!, order.id, tokens[order.id].trim()))} className="rounded-lg bg-slate-800 px-4 py-2 text-xs font-bold text-white hover:bg-slate-900 disabled:bg-slate-300 disabled:text-slate-800">{isBusy ? 'Please wait…' : 'Confirm handover'}</button>
                      </>}

                      {order.status === 'PICKED_UP' && <span className="text-xs font-semibold text-emerald-700">✓ Handed over to delivery partner</span>}
                      {order.status === 'REJECTED' && <span className="text-xs font-semibold text-rose-700">Order rejected</span>}
                      {order.status === 'CANCELLED' && <span className="text-xs font-semibold text-slate-500">Order cancelled</span>}
                    </div>
                  </article>
                );
              })}

              {visibleOrders.length === 0 && <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-sm text-slate-500">No orders match your search.</div>}
            </div>
          </>}

          {tab === 'INVENTORY' && <>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div><h2 className="text-2xl font-extrabold">Inventory</h2><p className="mt-1 text-sm text-slate-500">Live stock levels at {storeName(session.storeId)}.</p></div>
              <span className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-600">{inventory.length} products</span>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-2xl border border-slate-200 bg-white p-4"><div className="text-xs font-semibold text-slate-500">Total SKUs</div><div className="mt-2 text-2xl font-extrabold">{inventory.length}</div></div>
              <div className="rounded-2xl border border-slate-200 bg-white p-4"><div className="text-xs font-semibold text-slate-500">Low stock</div><div className="mt-2 text-2xl font-extrabold text-amber-600">{inventory.filter(i => i.lowStock).length}</div></div>
              <div className="rounded-2xl border border-slate-200 bg-white p-4"><div className="text-xs font-semibold text-slate-500">Units available</div><div className="mt-2 text-2xl font-extrabold text-emerald-600">{inventory.reduce((sum, i) => sum + i.available, 0)}</div></div>
            </div>

            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="overflow-x-auto">
                <table className="min-w-full text-left text-sm">
                  <thead className="bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    <tr>{['Product', 'SKU', 'On hand', 'Reserved', 'Available', 'Reorder at', 'Status'].map(h => <th key={h} className="px-4 py-4">{h}</th>)}</tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {inventory.map(item => (
                      <tr key={item.id} className="hover:bg-slate-50/70">
                        <td className="whitespace-nowrap px-4 py-4"><div className="font-bold">{item.name}</div><div className="text-xs text-slate-400">{item.unit}</div></td>
                        <td className="whitespace-nowrap px-4 py-4 font-mono text-xs text-slate-500">{item.sku}</td>
                        <td className="px-4 py-4 font-semibold">{item.onHand}</td>
                        <td className="px-4 py-4 text-slate-500">{item.reserved}</td>
                        <td className="px-4 py-4 font-extrabold">{item.available}</td>
                        <td className="px-4 py-4 text-slate-500">{item.threshold}</td>
                        <td className="px-4 py-4">
                          <div className="flex items-center gap-2">
                            <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${item.lowStock ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700'}`}>{item.lowStock ? 'LOW STOCK' : 'HEALTHY'}</span>
                            <button
                              type="button"
                              onClick={async () => {
                                await fetch('/api/v1/store-manager/inventory/alert', {
                                  method: 'POST',
                                  headers: {
                                    'Content-Type': 'application/json',
                                    Authorization: `Bearer ${token!}`,
                                  },
                                  body: JSON.stringify({
                                    productId: item.id,
                                    productName: item.name,
                                    availableQuantity: item.available,
                                  }),
                                });
                              }}
                              className="rounded-lg bg-amber-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-amber-700"
                            >
                              Alert Admin
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {inventory.length === 0 && <p className="p-8 text-center text-sm text-slate-400">No inventory records found.</p>}
              </div>
              <div className="border-t border-slate-100 px-4 py-3 text-xs text-slate-400">Inventory is read-only in this dashboard. Quantities are retrieved from the backend.</div>
            </div>
          </>}

          <footer className="pt-2 text-center text-[11px] text-slate-400">QuickKart Store Operations · Connected to backend</footer>
        </main>
      </div>
    </div>
  );
}
