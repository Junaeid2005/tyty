import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { auth, db, handleFirestoreError, OperationType, storage } from './firebase';
import {
  SEED_BANNERS,
  SEED_CATEGORIES,
  SEED_COLLECTIONS,
  SEED_LOOKS,
  SEED_PRODUCTS,
  SEED_SETTINGS,
} from './seedData';
import {
  Banner,
  Category,
  Collection,
  LinkedOrderRef,
  MatchdayLook,
  OrderRecord,
  OrderStatus,
  OrderTrackingRecord,
  PaymentStatus,
  Product,
  SavedAddress,
  StoreSettings,
  UserProfile,
} from './types';

function stripUndefined<T extends Record<string, any>>(obj: T): Record<string, any> {
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out;
}

// =========================================================================
// Public Catalog Reads (with graceful seed fallback before first admin seed)
// =========================================================================
export async function fetchStorefrontData(): Promise<{
  products: Product[];
  categories: Category[];
  collections: Collection[];
  looks: MatchdayLook[];
  banners: Banner[];
  settings: StoreSettings;
  fromFirestore: boolean;
}> {
  try {
    const [prodSnap, catSnap, colSnap, lookSnap, banSnap, setSnap] = await Promise.all([
      getDocs(query(collection(db, 'products'), where('status', '==', 'published'), limit(100))),
      getDocs(query(collection(db, 'categories'), where('active', '==', true), limit(50))),
      getDocs(query(collection(db, 'collections'), limit(50))),
      getDocs(query(collection(db, 'looks'), where('active', '==', true), limit(30))),
      getDocs(query(collection(db, 'banners'), where('active', '==', true), limit(10))),
      getDoc(doc(db, 'settings', 'store')),
    ]);

    const hasProducts = !prodSnap.empty;
    const products = hasProducts
      ? prodSnap.docs.map((d) => d.data() as Product)
      : SEED_PRODUCTS;
    const categories = !catSnap.empty
      ? (catSnap.docs.map((d) => d.data() as Category).sort((a, b) => a.sortOrder - b.sortOrder))
      : SEED_CATEGORIES;
    const collections = !colSnap.empty
      ? (colSnap.docs.map((d) => d.data() as Collection).sort((a, b) => a.sortOrder - b.sortOrder))
      : SEED_COLLECTIONS;
    const looks = !lookSnap.empty
      ? (lookSnap.docs.map((d) => d.data() as MatchdayLook).sort((a, b) => a.sortOrder - b.sortOrder))
      : SEED_LOOKS;
    const banners = !banSnap.empty
      ? (banSnap.docs.map((d) => d.data() as Banner).sort((a, b) => a.sortOrder - b.sortOrder))
      : SEED_BANNERS;
    const settings = setSnap.exists() ? (setSnap.data() as StoreSettings) : SEED_SETTINGS;

    return {
      products,
      categories,
      collections,
      looks,
      banners,
      settings,
      fromFirestore: hasProducts || setSnap.exists(),
    };
  } catch (err) {
    console.warn('Storefront Firestore read fell back to sample data:', err);
    return {
      products: SEED_PRODUCTS,
      categories: SEED_CATEGORIES,
      collections: SEED_COLLECTIONS,
      looks: SEED_LOOKS,
      banners: SEED_BANNERS,
      settings: SEED_SETTINGS,
      fromFirestore: false,
    };
  }
}

// One-time admin seed (explicit button action only, never on mount)
export async function seedSampleCatalogToFirestore(): Promise<void> {
  try {
    const batch = writeBatch(db);
    for (const c of SEED_CATEGORIES) {
      batch.set(doc(db, 'categories', c.id), stripUndefined(c));
    }
    for (const col of SEED_COLLECTIONS) {
      batch.set(doc(db, 'collections', col.id), stripUndefined(col));
    }
    for (const p of SEED_PRODUCTS) {
      batch.set(doc(db, 'products', p.id), stripUndefined({
        ...p,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }));
    }
    for (const l of SEED_LOOKS) {
      batch.set(doc(db, 'looks', l.id), stripUndefined(l));
    }
    for (const b of SEED_BANNERS) {
      batch.set(doc(db, 'banners', b.id), stripUndefined(b));
    }
    batch.set(doc(db, 'settings', 'store'), stripUndefined({
      ...SEED_SETTINGS,
      updatedAt: new Date().toISOString(),
    }));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'products/seed');
  }
}

// =========================================================================
// Admin Catalog Management
// =========================================================================
export async function fetchAllProductsAdmin(): Promise<Product[]> {
  try {
    const snap = await getDocs(query(collection(db, 'products'), limit(200)));
    return snap.docs.map((d) => d.data() as Product);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'products');
  }
}

export async function fetchAllCategoriesAdmin(): Promise<Category[]> {
  try {
    const snap = await getDocs(query(collection(db, 'categories'), limit(100)));
    return snap.docs.map((d) => d.data() as Category).sort((a, b) => a.sortOrder - b.sortOrder);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'categories');
  }
}

export async function fetchAllCollectionsAdmin(): Promise<Collection[]> {
  try {
    const snap = await getDocs(query(collection(db, 'collections'), limit(100)));
    return snap.docs.map((d) => d.data() as Collection).sort((a, b) => a.sortOrder - b.sortOrder);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'collections');
  }
}

export async function fetchAllLooksAdmin(): Promise<MatchdayLook[]> {
  try {
    const snap = await getDocs(query(collection(db, 'looks'), limit(100)));
    return snap.docs.map((d) => d.data() as MatchdayLook).sort((a, b) => a.sortOrder - b.sortOrder);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'looks');
  }
}

export async function fetchAllBannersAdmin(): Promise<Banner[]> {
  try {
    const snap = await getDocs(query(collection(db, 'banners'), limit(50)));
    return snap.docs.map((d) => d.data() as Banner).sort((a, b) => a.sortOrder - b.sortOrder);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'banners');
  }
}

export async function saveProduct(product: Product): Promise<void> {
  try {
    const payload = stripUndefined({
      ...product,
      updatedAt: new Date().toISOString(),
      createdAt: product.createdAt || new Date().toISOString(),
    });
    await setDoc(doc(db, 'products', product.id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `products/${product.id}`);
  }
}

export async function deleteProductDoc(productId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'products', productId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `products/${productId}`);
  }
}

export async function saveCategory(category: Category): Promise<void> {
  try {
    await setDoc(doc(db, 'categories', category.id), stripUndefined(category));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `categories/${category.id}`);
  }
}

export async function deleteCategoryDoc(categoryId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'categories', categoryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `categories/${categoryId}`);
  }
}

export async function saveCollection(col: Collection): Promise<void> {
  try {
    await setDoc(doc(db, 'collections', col.id), stripUndefined(col));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `collections/${col.id}`);
  }
}

export async function deleteCollectionDoc(colId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'collections', colId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `collections/${colId}`);
  }
}

export async function saveLook(look: MatchdayLook): Promise<void> {
  try {
    await setDoc(doc(db, 'looks', look.id), stripUndefined(look));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `looks/${look.id}`);
  }
}

export async function deleteLookDoc(lookId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'looks', lookId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `looks/${lookId}`);
  }
}

export async function saveBanner(banner: Banner): Promise<void> {
  try {
    await setDoc(doc(db, 'banners', banner.id), stripUndefined(banner));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `banners/${banner.id}`);
  }
}

export async function saveStoreSettings(settings: StoreSettings): Promise<void> {
  try {
    await setDoc(doc(db, 'settings', 'store'), stripUndefined({
      ...settings,
      updatedAt: new Date().toISOString(),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'settings/store');
  }
}

// Upload asset to organized Firebase Storage path
export async function uploadEmerexAsset(
  folder: 'products' | 'categories' | 'looks' | 'banners' | 'branding',
  entityId: string,
  file: File
): Promise<string> {
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const storagePath =
    folder === 'banners' || folder === 'branding'
      ? `${folder}/${Date.now()}_${safeName}`
      : `${folder}/${entityId}/${Date.now()}_${safeName}`;
  const storageRef = ref(storage, storagePath);
  await uploadBytes(storageRef, file, { contentType: file.type });
  return getDownloadURL(storageRef);
}

// =========================================================================
// Orders: Guest Atomic Write & Admin Fulfillment Updates
// =========================================================================
export async function persistPreparedOrder(params: {
  id: string;
  emerexOrderId: string;
  lookupHash: string;
  idempotencyKey: string;
  customerUid: string;
  customerName: string;
  phone: string;
  whatsapp?: string;
  district: string;
  city: string;
  address: string;
  postalCode?: string;
  instructions?: string;
  items: OrderRecord['items'];
  subtotal: number;
  discount: number;
  deliveryZoneName: string;
  deliveryCharge: number;
  total: number;
}): Promise<void> {
  const nowIso = new Date().toISOString();
  const initialHistory = [
    {
      status: 'Order Received' as OrderStatus,
      timestamp: nowIso,
      note: 'Order placed via Cash on Delivery.',
    },
  ];

  const orderDoc = {
    id: params.id,
    emerexOrderId: params.emerexOrderId,
    lookupHash: params.lookupHash,
    idempotencyKey: params.idempotencyKey,
    customerUid: params.customerUid,
    customerName: params.customerName,
    phone: params.phone,
    whatsapp: params.whatsapp || '',
    district: params.district,
    city: params.city,
    address: params.address,
    postalCode: params.postalCode || '',
    instructions: params.instructions || '',
    items: params.items,
    subtotal: params.subtotal,
    discount: params.discount,
    deliveryZoneName: params.deliveryZoneName,
    deliveryCharge: params.deliveryCharge,
    total: params.total,
    paymentMethod: 'COD' as const,
    paymentStatus: 'Pending' as const,
    status: 'Order Received' as OrderStatus,
    statusHistory: initialHistory,
    steadfastTrackingId: '',
    internalNotes: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const trackingDoc = {
    lookupHash: params.lookupHash,
    emerexOrderId: params.emerexOrderId,
    status: 'Order Received' as OrderStatus,
    statusHistory: initialHistory,
    items: params.items.map((item) => ({
      name: item.name,
      size: item.size,
      color: item.color,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      imageUrl: item.imageUrl || '',
    })),
    subtotal: params.subtotal,
    discount: params.discount,
    deliveryCharge: params.deliveryCharge,
    total: params.total,
    paymentMethod: 'COD' as const,
    steadfastTrackingId: '',
    updatedAt: serverTimestamp(),
  };

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'orders', params.id), orderDoc);
    batch.set(doc(db, 'order_tracking', params.lookupHash), trackingDoc);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `orders/${params.id}`);
  }
}

export async function fetchAllOrdersAdmin(): Promise<OrderRecord[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'orders'), orderBy('createdAt', 'desc'), limit(200))
    );
    return snap.docs.map((d) => d.data() as OrderRecord);
  } catch (error) {
    // Fallback without orderBy in case index is still building
    try {
      const snap = await getDocs(query(collection(db, 'orders'), limit(200)));
      return snap.docs.map((d) => d.data() as OrderRecord);
    } catch (innerErr) {
      handleFirestoreError(innerErr, OperationType.LIST, 'orders');
    }
  }
}

export async function updateOrderAdmin(
  order: OrderRecord,
  updates: {
    status: OrderStatus;
    paymentStatus: PaymentStatus;
    steadfastTrackingId: string;
    internalNotes: string;
    statusNote?: string;
  }
): Promise<void> {
  const statusChanged = updates.status !== order.status;
  const courierChanged = updates.steadfastTrackingId !== (order.steadfastTrackingId || '');
  const nextHistory = [...(order.statusHistory || [])];

  if (statusChanged) {
    nextHistory.push({
      status: updates.status,
      timestamp: new Date().toISOString(),
      note: updates.statusNote || `Updated to ${updates.status}`,
    });
  } else if (courierChanged && updates.steadfastTrackingId) {
    nextHistory.push({
      status: updates.status,
      timestamp: new Date().toISOString(),
      note: `Steadfast tracking ID recorded: ${updates.steadfastTrackingId}`,
    });
  }

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'orders', order.id), {
      status: updates.status,
      paymentStatus: updates.paymentStatus,
      steadfastTrackingId: updates.steadfastTrackingId,
      internalNotes: updates.internalNotes,
      statusHistory: nextHistory,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'order_tracking', order.lookupHash), {
      status: updates.status,
      steadfastTrackingId: updates.steadfastTrackingId,
      statusHistory: nextHistory,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${order.id}`);
  }
}

// =========================================================================
// Customer Accounts: Profile, Addresses, Order History & Verified Linking
// =========================================================================
export async function fetchCustomerOrders(uid: string): Promise<OrderRecord[]> {
  try {
    const snap = await getDocs(
      query(
        collection(db, 'orders'),
        where('customerUid', '==', uid),
        limit(50)
      )
    );
    return snap.docs.map((d) => d.data() as OrderRecord);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'orders');
  }
}

export async function fetchLinkedGuestOrders(uid: string): Promise<OrderTrackingRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'users', uid, 'linked_orders'), limit(30)));
    const refs = snap.docs.map((d) => d.data() as LinkedOrderRef);
    const results: OrderTrackingRecord[] = [];
    for (const r of refs) {
      const tSnap = await getDoc(doc(db, 'order_tracking', r.lookupHash));
      if (tSnap.exists()) {
        results.push(tSnap.data() as OrderTrackingRecord);
      }
    }
    return results;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `users/${uid}/linked_orders`);
  }
}

export async function linkVerifiedGuestOrder(
  uid: string,
  lookupHash: string,
  emerexOrderId: string
): Promise<void> {
  try {
    await setDoc(doc(db, 'users', uid, 'linked_orders', lookupHash), {
      lookupHash,
      emerexOrderId,
      linkedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `users/${uid}/linked_orders/${lookupHash}`);
  }
}

export async function upsertUserProfile(profile: UserProfile): Promise<void> {
  try {
    await setDoc(
      doc(db, 'users', profile.uid),
      stripUndefined({
        uid: profile.uid,
        displayName: profile.displayName || '',
        email: profile.email,
        phone: profile.phone || '',
        whatsapp: profile.whatsapp || '',
        photoURL: profile.photoURL || '',
        updatedAt: new Date().toISOString(),
      }),
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${profile.uid}`);
  }
}

export async function fetchUserProfile(uid: string): Promise<UserProfile | null> {
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    return snap.exists() ? (snap.data() as UserProfile) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${uid}`);
  }
}

export async function fetchSavedAddresses(uid: string): Promise<SavedAddress[]> {
  try {
    const snap = await getDocs(query(collection(db, 'users', uid, 'addresses'), limit(20)));
    return snap.docs.map((d) => d.data() as SavedAddress);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `users/${uid}/addresses`);
  }
}

export async function saveAddress(uid: string, address: SavedAddress): Promise<void> {
  try {
    await setDoc(doc(db, 'users', uid, 'addresses', address.id), stripUndefined(address));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/addresses/${address.id}`);
  }
}

export async function deleteAddress(uid: string, addressId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'users', uid, 'addresses', addressId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}/addresses/${addressId}`);
  }
}

export async function checkIsAdminUser(uid: string, email?: string | null, emailVerified?: boolean): Promise<boolean> {
  if (!uid || !emailVerified) return false;
  if (email === 'junaeidshohan@gmail.com') return true;
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function fetchTrackingByHashDirect(lookupHash: string): Promise<OrderTrackingRecord | null> {
  try {
    const snap = await getDoc(doc(db, 'order_tracking', lookupHash));
    return snap.exists() ? (snap.data() as OrderTrackingRecord) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `order_tracking/${lookupHash}`);
  }
}

export async function ensureAdminRoleDocExists(): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified || user.email !== 'junaeidshohan@gmail.com') return;
  try {
    const refDoc = doc(db, 'admins', user.uid);
    const snap = await getDoc(refDoc);
    if (!snap.exists()) {
      await setDoc(refDoc, {
        uid: user.uid,
        email: user.email,
        role: 'owner',
      });
    }
  } catch {
    // Non-fatal; email claim still grants owner access
  }
}

export async function updateBannerDelete(bannerId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'banners', bannerId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `banners/${bannerId}`);
  }
}

// Keep unused import guard clean
export { updateDoc };
