import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut as fbSignOut, User } from 'firebase/auth';
import { auth, googleProvider, testFirestoreConnection } from './firebase';
import {
  checkIsAdminUser,
  ensureAdminRoleDocExists,
  fetchStorefrontData,
  upsertUserProfile,
} from './firestoreService';
import { SEED_BANNERS, SEED_CATEGORIES, SEED_COLLECTIONS, SEED_LOOKS, SEED_PRODUCTS, SEED_SETTINGS } from './seedData';
import {
  AppRoute,
  Banner,
  CartItem,
  Category,
  Collection,
  MatchdayLook,
  Product,
  StoreSettings,
} from './types';

const CART_STORAGE_KEY = 'emerex_cart_v1';
const REDUCED_MOTION_KEY = 'emerex_reduced_motion_v1';

interface FlyEvent {
  id: number;
  startX: number;
  startY: number;
  flyX: number;
  flyY: number;
}

interface StoreContextValue {
  // Data
  products: Product[];
  categories: Category[];
  collections: Collection[];
  looks: MatchdayLook[];
  banners: Banner[];
  settings: StoreSettings;
  dataLoading: boolean;
  fromFirestore: boolean;
  refreshStorefront: () => Promise<void>;

  // Auth
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;

  // Routing (history API, step-by-step Back button support)
  route: AppRoute;
  navigate: (next: AppRoute, options?: { replace?: boolean }) => void;
  goBack: () => void;

  // Cart (localStorage persisted)
  cart: CartItem[];
  cartCount: number;
  cartSubtotal: number;
  cartDiscount: number;
  addToCart: (item: CartItem, originEl?: HTMLElement | null) => void;
  updateCartQty: (sku: string, lookId: string | undefined, qty: number) => void;
  removeFromCart: (sku: string, lookId: string | undefined) => void;
  clearCart: () => void;

  // UI & Preferences
  searchOpen: boolean;
  setSearchOpen: (open: boolean) => void;
  reducedMotion: boolean;
  toggleReducedMotion: () => void;
  announcement: string;
  toast: string | null;
  showToast: (msg: string) => void;
  cartIconRef: React.RefObject<HTMLButtonElement | null>;
  flyEvents: FlyEvent[];
  railScrollPosRef: React.MutableRefObject<number>;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function parseLocationToRoute(pathname: string, search: string): AppRoute {
  const params = new URLSearchParams(search);
  const cleanPath = pathname.replace(/\/+$/, '') || '/';

  if (cleanPath === '/') return { view: 'home' };
  if (cleanPath === '/shop') {
    return {
      view: 'shop',
      category: params.get('category') || undefined,
      collection: params.get('collection') || undefined,
      search: params.get('q') || undefined,
    };
  }
  if (cleanPath.startsWith('/product/')) {
    const slug = decodeURIComponent(cleanPath.slice('/product/'.length));
    if (slug) return { view: 'product', slug };
  }
  if (cleanPath === '/cart') return { view: 'cart' };
  if (cleanPath === '/checkout') return { view: 'checkout' };
  if (cleanPath === '/order-success') {
    return {
      view: 'order-success',
      orderId: params.get('id') || '',
      phone: params.get('p') || undefined,
    };
  }
  if (cleanPath === '/track') {
    return { view: 'track', orderId: params.get('id') || undefined };
  }
  if (cleanPath === '/account') return { view: 'account' };
  if (cleanPath === '/admin') return { view: 'admin' };
  return { view: 'home' };
}

export function routeToUrl(route: AppRoute): string {
  switch (route.view) {
    case 'home':
      return '/';
    case 'shop': {
      const p = new URLSearchParams();
      if (route.category) p.set('category', route.category);
      if (route.collection) p.set('collection', route.collection);
      if (route.search) p.set('q', route.search);
      const q = p.toString();
      return q ? `/shop?${q}` : '/shop';
    }
    case 'product':
      return `/product/${encodeURIComponent(route.slug)}`;
    case 'cart':
      return '/cart';
    case 'checkout':
      return '/checkout';
    case 'order-success': {
      const p = new URLSearchParams();
      if (route.orderId) p.set('id', route.orderId);
      return `/order-success?${p.toString()}`;
    }
    case 'track': {
      return route.orderId ? `/track?id=${encodeURIComponent(route.orderId)}` : '/track';
    }
    case 'account':
      return '/account';
    case 'admin':
      return '/admin';
  }
}

function loadInitialCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadInitialReducedMotion(): boolean {
  try {
    const saved = localStorage.getItem(REDUCED_MOTION_KEY);
    if (saved !== null) return saved === '1';
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [products, setProducts] = useState<Product[]>(SEED_PRODUCTS);
  const [categories, setCategories] = useState<Category[]>(SEED_CATEGORIES);
  const [collections, setCollections] = useState<Collection[]>(SEED_COLLECTIONS);
  const [looks, setLooks] = useState<MatchdayLook[]>(SEED_LOOKS);
  const [banners, setBanners] = useState<Banner[]>(SEED_BANNERS);
  const [settings, setSettings] = useState<StoreSettings>(SEED_SETTINGS);
  const [dataLoading, setDataLoading] = useState(true);
  const [fromFirestore, setFromFirestore] = useState(false);

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  const [route, setRoute] = useState<AppRoute>(() =>
    parseLocationToRoute(window.location.pathname, window.location.search)
  );

  const [cart, setCart] = useState<CartItem[]>(loadInitialCart);
  const [searchOpen, setSearchOpen] = useState(false);
  const [reducedMotion, setReducedMotion] = useState<boolean>(loadInitialReducedMotion);
  const [announcement, setAnnouncement] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const [flyEvents, setFlyEvents] = useState<FlyEvent[]>([]);
  const cartIconRef = useRef<HTMLButtonElement | null>(null);
  const railScrollPosRef = useRef<number>(0);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setAnnouncement(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  const refreshStorefront = useCallback(async () => {
    setDataLoading(true);
    const data = await fetchStorefrontData();
    setProducts(data.products);
    setCategories(data.categories);
    setCollections(data.collections);
    setLooks(data.looks);
    setBanners(data.banners);
    setSettings(data.settings);
    setFromFirestore(data.fromFirestore);
    setDataLoading(false);
  }, []);

  // Boot Firestore connection check & public storefront data
  useEffect(() => {
    testFirestoreConnection();
    refreshStorefront();
  }, [refreshStorefront]);

  // Apply reduced motion class
  useEffect(() => {
    if (reducedMotion) {
      document.documentElement.classList.add('reduced-motion');
    } else {
      document.documentElement.classList.remove('reduced-motion');
    }
    try {
      localStorage.setItem(REDUCED_MOTION_KEY, reducedMotion ? '1' : '0');
    } catch {
      // ignore storage errors
    }
  }, [reducedMotion]);

  // Sync dynamic favicon and title from admin settings
  useEffect(() => {
    if (settings.faviconUrl) {
      let link = document.querySelector<HTMLLinkElement>("link[rel='icon']");
      if (!link) {
        link = document.createElement('link');
        link.rel = 'icon';
        document.head.appendChild(link);
      }
      link.href = settings.faviconUrl;
    }
  }, [settings.faviconUrl]);

  useEffect(() => {
    const brand = settings.brandName || 'EMEREX';
    switch (route.view) {
      case 'home':
        document.title = `${brand} — Premium Sportswear & Matchday Kits`;
        break;
      case 'shop':
        document.title = `Shop Sportswear — ${brand}`;
        break;
      case 'product': {
        const prod = products.find((p) => p.slug === route.slug);
        document.title = prod ? `${prod.name} — ${brand}` : `Product — ${brand}`;
        break;
      }
      case 'cart':
        document.title = `Your Bag — ${brand}`;
        break;
      case 'checkout':
        document.title = `Guest Checkout — ${brand}`;
        break;
      case 'track':
        document.title = `Track Order — ${brand}`;
        break;
      case 'account':
        document.title = `My Account — ${brand}`;
        break;
      case 'admin':
        document.title = `Admin Portal — ${brand}`;
        break;
      default:
        document.title = brand;
    }
  }, [route, products, settings.brandName]);

  // Persist cart to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore storage quota errors
    }
  }, [cart]);

  // Firebase Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        const admin = await checkIsAdminUser(nextUser.uid, nextUser.email, nextUser.emailVerified);
        setIsAdmin(admin);
        if (admin) {
          ensureAdminRoleDocExists();
        }
        try {
          await upsertUserProfile({
            uid: nextUser.uid,
            displayName: nextUser.displayName || '',
            email: nextUser.email || '',
            photoURL: nextUser.photoURL || '',
          });
        } catch {
          // non-blocking profile sync
        }
      } else {
        setIsAdmin(false);
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Browser history sync
  useEffect(() => {
    const handlePopState = () => {
      setRoute(parseLocationToRoute(window.location.pathname, window.location.search));
      setSearchOpen(false);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigate = useCallback((next: AppRoute, options?: { replace?: boolean }) => {
    const targetUrl = routeToUrl(next);
    if (options?.replace) {
      window.history.replaceState(null, '', targetUrl);
    } else {
      window.history.pushState(null, '', targetUrl);
    }
    setRoute(next);
    setSearchOpen(false);
    if (next.view !== 'home') {
      window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
    }
  }, [reducedMotion]);

  const goBack = useCallback(() => {
    if (window.history.length > 1) {
      window.history.back();
    } else {
      navigate({ view: 'home' });
    }
  }, [navigate]);

  const signInWithGoogle = useCallback(async () => {
    await signInWithPopup(auth, googleProvider);
  }, []);

  const signOutUser = useCallback(async () => {
    await fbSignOut(auth);
    showToast('Signed out');
  }, [showToast]);

  const addToCart = useCallback(
    (incoming: CartItem, originEl?: HTMLElement | null) => {
      setCart((prev) => {
        const idx = prev.findIndex(
          (item) => item.sku === incoming.sku && (item.lookId || '') === (incoming.lookId || '')
        );
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = {
            ...next[idx],
            quantity: Math.min(50, next[idx].quantity + incoming.quantity),
          };
          return next;
        }
        return [...prev, incoming];
      });

      showToast(`Added ${incoming.name} (${incoming.size}) to bag`);

      // Non-blocking lightweight bag-fly visual
      if (!reducedMotion && originEl && cartIconRef.current) {
        const o = originEl.getBoundingClientRect();
        const t = cartIconRef.current.getBoundingClientRect();
        const id = Date.now() + Math.floor(Math.random() * 1000);
        setFlyEvents((prev) => [
          ...prev.slice(-3),
          {
            id,
            startX: o.left + o.width / 2,
            startY: o.top + o.height / 2,
            flyX: t.left + t.width / 2 - (o.left + o.width / 2),
            flyY: t.top + t.height / 2 - (o.top + o.height / 2),
          },
        ]);
        window.setTimeout(() => {
          setFlyEvents((prev) => prev.filter((e) => e.id !== id));
        }, 560);
      }
    },
    [reducedMotion, showToast]
  );

  const updateCartQty = useCallback((sku: string, lookId: string | undefined, qty: number) => {
    setCart((prev) => {
      if (qty <= 0) {
        return prev.filter((i) => !(i.sku === sku && (i.lookId || '') === (lookId || '')));
      }
      return prev.map((i) =>
        i.sku === sku && (i.lookId || '') === (lookId || '')
          ? { ...i, quantity: Math.min(50, qty) }
          : i
      );
    });
  }, []);

  const removeFromCart = useCallback((sku: string, lookId: string | undefined) => {
    setCart((prev) => prev.filter((i) => !(i.sku === sku && (i.lookId || '') === (lookId || ''))));
    showToast('Removed item from bag');
  }, [showToast]);

  const clearCart = useCallback(() => {
    setCart([]);
  }, []);

  const toggleReducedMotion = useCallback(() => {
    setReducedMotion((v) => !v);
  }, []);

  const cartCount = useMemo(() => cart.reduce((acc, i) => acc + i.quantity, 0), [cart]);
  const cartSubtotal = useMemo(
    () => cart.reduce((acc, i) => acc + i.unitPrice * i.quantity, 0),
    [cart]
  );
  const cartDiscount = useMemo(
    () =>
      cart.reduce((acc, i) => {
        if (!i.lookDiscountPercent || i.lookDiscountPercent <= 0) return acc;
        return acc + Math.round((i.unitPrice * i.quantity * i.lookDiscountPercent) / 100);
      }, 0),
    [cart]
  );

  const value = useMemo<StoreContextValue>(
    () => ({
      products,
      categories,
      collections,
      looks,
      banners,
      settings,
      dataLoading,
      fromFirestore,
      refreshStorefront,
      user,
      authReady,
      isAdmin,
      signInWithGoogle,
      signOutUser,
      route,
      navigate,
      goBack,
      cart,
      cartCount,
      cartSubtotal,
      cartDiscount,
      addToCart,
      updateCartQty,
      removeFromCart,
      clearCart,
      searchOpen,
      setSearchOpen,
      reducedMotion,
      toggleReducedMotion,
      announcement,
      toast,
      showToast,
      cartIconRef,
      flyEvents,
      railScrollPosRef,
    }),
    [
      products,
      categories,
      collections,
      looks,
      banners,
      settings,
      dataLoading,
      fromFirestore,
      refreshStorefront,
      user,
      authReady,
      isAdmin,
      signInWithGoogle,
      signOutUser,
      route,
      navigate,
      goBack,
      cart,
      cartCount,
      cartSubtotal,
      cartDiscount,
      addToCart,
      updateCartQty,
      removeFromCart,
      clearCart,
      searchOpen,
      reducedMotion,
      toggleReducedMotion,
      announcement,
      toast,
      showToast,
      flyEvents,
    ]
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
};

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
