import React from 'react';
import { ShoppingBag } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Footer } from './components/Footer';
import { Navbar } from './components/Navbar';
import { StoreProvider, useStore } from './lib/storeContext';
import { AccountPage } from './pages/AccountPage';
import { AdminPage } from './pages/AdminPage';
import { CartPage } from './pages/CartPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { HomePage } from './pages/HomePage';
import { OrderSuccessPage } from './pages/OrderSuccessPage';
import { ProductPage } from './pages/ProductPage';
import { ShopPage } from './pages/ShopPage';
import { TrackOrderPage } from './pages/TrackOrderPage';

const AppShell: React.FC = () => {
  const { route, announcement, toast, flyEvents } = useStore();

  const renderView = () => {
    switch (route.view) {
      case 'home':
        return <HomePage />;
      case 'shop':
        return <ShopPage />;
      case 'product':
        return <ProductPage slug={route.slug} />;
      case 'cart':
        return <CartPage />;
      case 'checkout':
        return <CheckoutPage />;
      case 'order-success':
        return <OrderSuccessPage orderId={route.orderId} />;
      case 'track':
        return <TrackOrderPage initialOrderId={route.orderId} />;
      case 'account':
        return <AccountPage />;
      case 'admin':
        return <AdminPage />;
      default:
        return <HomePage />;
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F7F4] text-[#101211]">
      <Navbar />

      <div className="flex-1">{renderView()}</div>

      {route.view !== 'admin' && <Footer />}

      {/* Screen-reader live region for cart and action announcements */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>

      {/* Non-blocking toast notification */}
      {toast && (
        <div
          role="status"
          className="no-print fixed bottom-5 left-1/2 -translate-x-1/2 z-50 bg-[#101211] text-white px-5 py-3 text-xs font-medium tracking-wide border border-[#008F5A] whitespace-nowrap max-w-[92vw] truncate"
        >
          {toast}
        </div>
      )}

      {/* Lightweight bag-fly micro-animation particles */}
      {flyEvents.map((ev) => (
        <div
          key={ev.id}
          aria-hidden="true"
          className="bag-fly-particle fixed z-50 w-7 h-7 bg-[#008F5A] text-white flex items-center justify-center"
          style={
            {
              left: ev.startX - 14,
              top: ev.startY - 14,
              '--fly-x': `${ev.flyX}px`,
              '--fly-y': `${ev.flyY}px`,
            } as React.CSSProperties
          }
        >
          <ShoppingBag className="w-3.5 h-3.5" />
        </div>
      ))}
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <StoreProvider>
        <AppShell />
      </StoreProvider>
    </ErrorBoundary>
  );
}
