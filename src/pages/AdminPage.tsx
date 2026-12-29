import React, { useEffect, useMemo, useState } from 'react';
import { Database, LogOut, ShieldAlert } from 'lucide-react';
import { AdminCatalogTab } from '../components/admin/AdminCatalogTab';
import { AdminOrdersTab } from '../components/admin/AdminOrdersTab';
import { AdminSettingsTab } from '../components/admin/AdminSettingsTab';
import {
  fetchAllBannersAdmin,
  fetchAllCategoriesAdmin,
  fetchAllCollectionsAdmin,
  fetchAllLooksAdmin,
  fetchAllOrdersAdmin,
  fetchAllProductsAdmin,
  seedSampleCatalogToFirestore,
} from '../lib/firestoreService';
import { useStore } from '../lib/storeContext';
import { Banner, Category, Collection, MatchdayLook, OrderRecord, Product } from '../lib/types';
import { formatBDT } from '../lib/utils';

export const AdminPage: React.FC = () => {
  const {
    user,
    authReady,
    isAdmin,
    settings,
    signInWithGoogle,
    signOutUser,
    refreshStorefront,
    navigate,
    showToast,
  } = useStore();

  const [tab, setTab] = useState<'dashboard' | 'orders' | 'catalog' | 'settings'>('dashboard');
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [looks, setLooks] = useState<MatchdayLook[]>([]);
  const [banners, setBanners] = useState<Banner[]>([]);
  const [loading, setLoading] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const loadAdminData = async () => {
    setLoading(true);
    try {
      const [ord, prod, cat, col, lk, ban] = await Promise.all([
        fetchAllOrdersAdmin().catch(() => []),
        fetchAllProductsAdmin().catch(() => []),
        fetchAllCategoriesAdmin().catch(() => []),
        fetchAllCollectionsAdmin().catch(() => []),
        fetchAllLooksAdmin().catch(() => []),
        fetchAllBannersAdmin().catch(() => []),
      ]);
      setOrders(ord);
      setProducts(prod);
      setCategories(cat);
      setCollections(col);
      setLooks(lk);
      setBanners(ban);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (authReady && isAdmin) {
      loadAdminData();
    }
  }, [authReady, isAdmin]);

  const metrics = useMemo(() => {
    const totalSales = orders
      .filter((o) => o.status !== 'Cancelled')
      .reduce((sum, o) => sum + o.total, 0);
    const newOrders = orders.filter((o) => o.status === 'Order Received').length;
    const confirmed = orders.filter((o) => o.status === 'Confirmed').length;
    const pending = orders.filter((o) =>
      ['Preparing', 'Ready for Courier', 'Handed to Courier'].includes(o.status)
    ).length;
    const delivered = orders.filter((o) => o.status === 'Delivered').length;
    const cancelled = orders.filter((o) => o.status === 'Cancelled').length;
    const lowStockVariants = products.reduce(
      (count, p) => count + p.variants.filter((v) => v.stock <= 5).length,
      0
    );
    return {
      totalOrders: orders.length,
      totalSales,
      newOrders,
      confirmed,
      pending,
      delivered,
      cancelled,
      totalProducts: products.length,
      lowStockVariants,
    };
  }, [orders, products]);

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await seedSampleCatalogToFirestore();
      await loadAdminData();
      await refreshStorefront();
      showToast('Sample sportswear catalog seeded to Firestore');
    } catch {
      showToast('Failed to seed sample catalog');
    } finally {
      setSeeding(false);
    }
  };

  if (!authReady) {
    return (
      <main className="max-w-lg mx-auto px-4 py-20 text-center text-sm text-[#101211]/60">
        Verifying admin access...
      </main>
    );
  }

  if (!user) {
    return (
      <main className="max-w-lg mx-auto px-4 py-20">
        <div className="bg-white border border-[#E5E7E4] p-8 md:p-10 space-y-6 text-center">
          <p className="font-label text-[10px] text-[#008F5A]">Protected Portal</p>
          <h1 className="font-display-condensed text-4xl uppercase">Emerex Admin Portal</h1>
          <p className="text-sm text-[#101211]/65">
            Sign in with your authorized administrator Google account to manage orders, products, Matchday Looks, and store settings.
          </p>
          <button
            type="button"
            onClick={() => signInWithGoogle()}
            className="w-full min-h-[50px] bg-[#101211] text-white font-nav-wide text-xs uppercase hover:bg-[#008F5A] transition-colors"
          >
            Sign in with Google
          </button>
        </div>
      </main>
    );
  }

  if (!isAdmin) {
    return (
      <main className="max-w-lg mx-auto px-4 py-20">
        <div className="bg-white border border-[#E5E7E4] p-8 space-y-5 text-center">
          <ShieldAlert className="w-10 h-10 text-[#B91C1C] mx-auto" />
          <h1 className="font-display-condensed text-3xl uppercase">Access Restricted</h1>
          <p className="text-sm text-[#101211]/70">
            Signed in as <strong>{user.email}</strong>. This account does not have administrator permissions. Normal customer accounts cannot access the admin portal.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => navigate({ view: 'home' })}
              className="min-h-[44px] px-5 border border-[#101211] font-nav-wide text-xs uppercase"
            >
              Back to Store
            </button>
            <button
              type="button"
              onClick={signOutUser}
              className="min-h-[44px] px-5 bg-[#101211] text-white font-nav-wide text-xs uppercase"
            >
              Sign Out
            </button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="max-w-[1440px] mx-auto px-4 md:px-8 py-8 md:py-10 space-y-6">
      <div className="no-print flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E5E7E4] pb-5">
        <div>
          <p className="font-label text-[10px] text-[#008F5A] mb-1">
            ADMIN PORTAL · {user.email}
          </p>
          <h1 className="font-display-condensed text-4xl md:text-5xl uppercase">Store Control</h1>
        </div>

        <div className="flex flex-wrap gap-2">
          {products.length === 0 && (
            <button
              type="button"
              disabled={seeding}
              onClick={handleSeed}
              className="min-h-[42px] px-4 bg-[#008F5A] text-white font-nav-wide text-[10px] uppercase flex items-center gap-1.5"
            >
              <Database className="w-3.5 h-3.5" />
              {seeding ? 'Seeding...' : 'Seed Sample Catalog'}
            </button>
          )}
          <button
            type="button"
            onClick={() => navigate({ view: 'home' })}
            className="min-h-[42px] px-4 border border-[#101211] font-nav-wide text-[10px] uppercase"
          >
            View Storefront
          </button>
          <button
            type="button"
            onClick={signOutUser}
            className="min-h-[42px] px-4 border border-[#E5E7E4] font-nav-wide text-[10px] uppercase flex items-center gap-1.5"
          >
            <LogOut className="w-3.5 h-3.5" /> Sign Out
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="no-print flex overflow-x-auto no-scrollbar border-b border-[#E5E7E4] gap-1">
        {[
          { id: 'dashboard' as const, label: 'Dashboard' },
          { id: 'orders' as const, label: `Orders (${orders.length})` },
          { id: 'catalog' as const, label: 'Catalog & Looks' },
          { id: 'settings' as const, label: 'Website Settings' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`min-h-[44px] px-5 font-nav-wide text-[11px] uppercase whitespace-nowrap border-b-2 transition-colors ${
              tab === t.id
                ? 'border-[#008F5A] text-[#008F5A]'
                : 'border-transparent text-[#101211]/65 hover:text-[#101211]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <p className="text-sm text-[#101211]/60 py-8">Loading store data...</p>
      ) : tab === 'dashboard' ? (
        <div className="space-y-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: 'Total Sales (excl. cancelled)', value: formatBDT(metrics.totalSales) },
              { label: 'Total Orders', value: String(metrics.totalOrders) },
              { label: 'New / Order Received', value: String(metrics.newOrders) },
              { label: 'Confirmed', value: String(metrics.confirmed) },
              { label: 'In Fulfillment / Courier', value: String(metrics.pending) },
              { label: 'Delivered', value: String(metrics.delivered) },
              { label: 'Cancelled', value: String(metrics.cancelled) },
              { label: 'Low-Stock Variants (≤5)', value: String(metrics.lowStockVariants) },
            ].map((kpi) => (
              <div key={kpi.label} className="bg-white border border-[#E5E7E4] p-5 space-y-1.5">
                <p className="font-label text-[10px] text-[#101211]/55">{kpi.label}</p>
                <p className="font-display-condensed text-3xl md:text-4xl tabular-nums text-[#101211]">
                  {kpi.value}
                </p>
              </div>
            ))}
          </div>

          <div className="bg-white border border-[#E5E7E4]">
            <div className="p-4 border-b border-[#E5E7E4] flex items-center justify-between">
              <h2 className="font-display-condensed text-2xl uppercase">Recent Orders</h2>
              <button
                type="button"
                onClick={() => setTab('orders')}
                className="text-xs font-semibold text-[#008F5A] hover:underline"
              >
                Manage All →
              </button>
            </div>
            {orders.length === 0 ? (
              <p className="p-6 text-sm text-[#101211]/60">No orders placed yet.</p>
            ) : (
              <div className="divide-y divide-[#E5E7E4]">
                {orders.slice(0, 6).map((ord) => (
                  <div key={ord.id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-sm">
                    <div>
                      <p className="font-mono font-semibold text-xs">{ord.emerexOrderId}</p>
                      <p className="text-xs text-[#101211]/60">
                        {ord.customerName} · {ord.district}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold tabular-nums">{formatBDT(ord.total)}</p>
                      <p className="text-xs text-[#008F5A] font-medium">{ord.status}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : tab === 'orders' ? (
        <AdminOrdersTab orders={orders} onRefresh={loadAdminData} />
      ) : tab === 'catalog' ? (
        <AdminCatalogTab
          products={products}
          categories={categories}
          collections={collections}
          looks={looks}
          onRefresh={async () => {
            await loadAdminData();
            await refreshStorefront();
          }}
        />
      ) : (
        <AdminSettingsTab
          initialSettings={settings}
          banners={banners}
          onRefresh={async () => {
            await loadAdminData();
            await refreshStorefront();
          }}
        />
      )}
    </main>
  );
};
