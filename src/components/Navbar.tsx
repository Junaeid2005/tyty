import React, { useEffect, useRef, useState } from 'react';
import { Menu, Search, ShoppingBag, User, X } from 'lucide-react';
import { useStore } from '../lib/storeContext';
import { formatBDT, getEffectivePrice } from '../lib/utils';
import { SafeImage } from './SafeImage';

export const Navbar: React.FC = () => {
  const {
    settings,
    banners,
    products,
    categories,
    route,
    navigate,
    cartCount,
    cartIconRef,
    searchOpen,
    setSearchOpen,
    isAdmin,
    user,
  } = useStore();

  const [menuOpen, setMenuOpen] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const searchInputRef = useRef<HTMLInputElement>(null);
  const menuPanelRef = useRef<HTMLDivElement>(null);

  const activeBanner = banners.find((b) => b.active);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        setSearchOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [setSearchOpen]);

  useEffect(() => {
    if (searchOpen) {
      setTimeout(() => searchInputRef.current?.focus(), 40);
    }
  }, [searchOpen]);

  const handleLink = (next: Parameters<typeof navigate>[0]) => {
    setMenuOpen(false);
    setSearchOpen(false);
    navigate(next);
  };

  const searchResults = searchTerm.trim()
    ? products
        .filter((p) => {
          const q = searchTerm.toLowerCase();
          return (
            p.name.toLowerCase().includes(q) ||
            p.categoryName.toLowerCase().includes(q) ||
            (p.collectionName || '').toLowerCase().includes(q)
          );
        })
        .slice(0, 6)
    : [];

  return (
    <>
      {activeBanner && !bannerDismissed && route.view !== 'admin' && (
        <div className="no-print bg-[#101211] text-[#F7F7F4] h-8 px-4 flex items-center justify-center relative text-[11px] tracking-[0.06em]">
          <button
            type="button"
            onClick={() => handleLink({ view: 'shop' })}
            className="truncate max-w-[85%] hover:text-[#008F5A] transition-colors"
          >
            {activeBanner.text}
          </button>
          <button
            type="button"
            onClick={() => setBannerDismissed(true)}
            aria-label="Dismiss announcement"
            className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 flex items-center justify-center text-[#F7F7F4]/70 hover:text-white"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <header className="no-print sticky top-0 z-40 h-14 bg-[#F7F7F4]/95 backdrop-blur-sm border-b border-[#E5E7E4]">
        <div className="max-w-[1440px] mx-auto h-full px-4 md:px-8 flex items-center justify-between gap-4 md:gap-8">
          {/* Zone 1: Wordmark / replaceable Logo */}
          <button
            type="button"
            onClick={() => handleLink({ view: 'home' })}
            className="flex items-center gap-2 min-h-[44px] whitespace-nowrap shrink-0 text-left"
            aria-label={`${settings.brandName || 'EMEREX'} home`}
          >
            {settings.logoUrl ? (
              <img
                src={settings.logoUrl}
                alt={settings.brandName || 'EMEREX'}
                className="h-7 w-auto object-contain"
                referrerPolicy="no-referrer"
              />
            ) : (
              <span className="font-wordmark text-[19px] tracking-[0.08em] text-[#101211]">
                {settings.brandName || 'EMEREX'}
              </span>
            )}
          </button>

          {/* Zone 2: Desktop Center Links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-[11px] uppercase font-nav-wide"
          >
            <button
              type="button"
              onClick={() => handleLink({ view: 'shop' })}
              className={`min-h-[44px] whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                route.view === 'shop' && !route.category && !route.collection
                  ? 'border-[#008F5A] text-[#008F5A]'
                  : 'border-transparent text-[#101211] hover:text-[#008F5A]'
              }`}
            >
              Shop
            </button>
            <button
              type="button"
              onClick={() => handleLink({ view: 'shop', category: categories[0]?.slug || 'jerseys' })}
              className={`min-h-[44px] whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                route.view === 'shop' && route.category
                  ? 'border-[#008F5A] text-[#008F5A]'
                  : 'border-transparent text-[#101211] hover:text-[#008F5A]'
              }`}
            >
              Categories
            </button>
            <button
              type="button"
              onClick={() => handleLink({ view: 'shop', collection: 'matchday-26' })}
              className={`min-h-[44px] whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                route.view === 'shop' && route.collection
                  ? 'border-[#008F5A] text-[#008F5A]'
                  : 'border-transparent text-[#101211] hover:text-[#008F5A]'
              }`}
            >
              Collections
            </button>
            <button
              type="button"
              onClick={() => handleLink({ view: 'track' })}
              className={`min-h-[44px] whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                route.view === 'track'
                  ? 'border-[#008F5A] text-[#008F5A]'
                  : 'border-transparent text-[#101211] hover:text-[#008F5A]'
              }`}
            >
              Track Order
            </button>
          </nav>

          {/* Zone 3: Right Controls (Desktop + Mobile) */}
          <div className="flex items-center gap-1 md:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen(!searchOpen)}
              aria-label="Search products"
              className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[#101211] hover:text-[#008F5A] transition-colors"
            >
              <Search className="w-[18px] h-[18px] stroke-[1.75]" />
            </button>

            <button
              type="button"
              onClick={() => handleLink({ view: 'account' })}
              aria-label={user ? 'My Account' : 'Sign in or My Account'}
              className={`hidden md:flex min-w-[44px] min-h-[44px] items-center justify-center transition-colors ${
                route.view === 'account' ? 'text-[#008F5A]' : 'text-[#101211] hover:text-[#008F5A]'
              }`}
            >
              <User className="w-[18px] h-[18px] stroke-[1.75]" />
            </button>

            <button
              ref={cartIconRef}
              type="button"
              onClick={() => handleLink({ view: 'cart' })}
              aria-label={`Shopping bag with ${cartCount} item${cartCount === 1 ? '' : 's'}`}
              className={`relative min-w-[44px] min-h-[44px] flex items-center justify-center transition-colors ${
                route.view === 'cart' ? 'text-[#008F5A]' : 'text-[#101211] hover:text-[#008F5A]'
              }`}
            >
              <ShoppingBag className="w-[18px] h-[18px] stroke-[1.75]" />
              {cartCount > 0 && (
                <span className="absolute top-1.5 right-1 min-w-[17px] h-[17px] px-1 bg-[#008F5A] text-white text-[10px] font-bold tabular-nums flex items-center justify-center leading-none">
                  {cartCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="Open menu"
              className="md:hidden min-w-[44px] min-h-[44px] flex items-center justify-center text-[#101211]"
            >
              <Menu className="w-5 h-5 stroke-[1.75]" />
            </button>
          </div>
        </div>
      </header>

      {/* Instant Search Overlay */}
      {searchOpen && (
        <div
          className="no-print fixed inset-0 z-50 bg-[#101211]/40"
          onClick={() => setSearchOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Search store"
        >
          <div
            className="bg-[#FFFFFF] border-b border-[#E5E7E4] w-full"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="max-w-[1440px] mx-auto px-4 md:px-8 py-4">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleLink({ view: 'shop', search: searchTerm.trim() || undefined });
                }}
                className="flex items-center gap-3 border-b-2 border-[#101211] pb-2"
              >
                <Search className="w-5 h-5 text-[#101211]/60 shrink-0" aria-hidden="true" />
                <input
                  ref={searchInputRef}
                  type="search"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search jerseys, shorts, training kits..."
                  className="w-full bg-transparent text-base md:text-lg outline-none placeholder:text-[#101211]/40"
                />
                <button
                  type="button"
                  onClick={() => setSearchOpen(false)}
                  aria-label="Close search"
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[#101211]"
                >
                  <X className="w-5 h-5" />
                </button>
              </form>

              {searchTerm.trim().length > 0 && (
                <div className="pt-4">
                  {searchResults.length === 0 ? (
                    <p className="text-sm text-[#101211]/60 py-3">
                      No products matched &ldquo;{searchTerm}&rdquo;.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {searchResults.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => handleLink({ view: 'product', slug: p.slug })}
                          className="flex items-center gap-4 text-left p-2 border border-transparent hover:border-[#E5E7E4] hover:bg-[#F7F7F4] transition-colors"
                        >
                          <div className="w-16 h-20 bg-[#F7F7F4] shrink-0 overflow-hidden">
                            <SafeImage
                              src={p.images[0]?.url}
                              alt={p.name}
                              className="w-full h-full object-contain"
                              blendMultiply
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="font-label text-[10px] text-[#101211]/55">{p.categoryName}</p>
                            <p className="text-sm font-semibold truncate">{p.name}</p>
                            <p className="text-sm tabular-nums text-[#008F5A] font-medium">
                              {formatBDT(getEffectivePrice(p.price, p.salePrice))}
                            </p>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Mobile Navigation Drawer */}
      {menuOpen && (
        <div
          className="no-print fixed inset-0 z-50 md:hidden bg-[#101211]/50"
          onClick={() => setMenuOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation menu"
        >
          <div
            ref={menuPanelRef}
            onClick={(e) => e.stopPropagation()}
            className="absolute right-0 top-0 bottom-0 w-[min(320px,86vw)] bg-[#F7F7F4] border-l border-[#E5E7E4] flex flex-col"
          >
            <div className="h-14 px-5 border-b border-[#E5E7E4] flex items-center justify-between">
              <span className="font-wordmark text-base tracking-[0.08em]">
                {settings.brandName || 'EMEREX'}
              </span>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label="Close menu"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto px-5 py-4 divide-y divide-[#E5E7E4]">
              {[
                { label: 'Home', target: { view: 'home' } as const },
                { label: 'Shop', target: { view: 'shop' } as const },
                {
                  label: 'Categories',
                  target: { view: 'shop', category: categories[0]?.slug || 'jerseys' } as const,
                },
                {
                  label: 'Collections',
                  target: { view: 'shop', collection: 'matchday-26' } as const,
                },
                { label: 'Track Order', target: { view: 'track' } as const },
                { label: 'My Account', target: { view: 'account' } as const },
                ...(isAdmin ? [{ label: 'Admin Portal', target: { view: 'admin' } as const }] : []),
              ].map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => handleLink(item.target)}
                  className="w-full min-h-[52px] flex items-center justify-between text-left font-nav-wide text-sm uppercase tracking-[0.08em] text-[#101211] hover:text-[#008F5A]"
                >
                  <span>{item.label}</span>
                  <span className="text-[#101211]/35">→</span>
                </button>
              ))}
            </nav>

            <div className="p-5 border-t border-[#E5E7E4] text-xs text-[#101211]/60 space-y-1">
              <p className="font-label text-[10px]">Cash on Delivery · Bangladesh</p>
              <p>{settings.contactPhone}</p>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
