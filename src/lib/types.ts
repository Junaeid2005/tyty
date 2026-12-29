export type OrderStatus =
  | 'Order Received'
  | 'Confirmed'
  | 'Preparing'
  | 'Ready for Courier'
  | 'Handed to Courier'
  | 'Delivered'
  | 'Cancelled';

export const ORDER_TIMELINE_STEPS: OrderStatus[] = [
  'Order Received',
  'Confirmed',
  'Preparing',
  'Ready for Courier',
  'Handed to Courier',
  'Delivered',
];

export type PaymentStatus = 'Pending' | 'Paid' | 'Refunded';
export type ProductStatus = 'published' | 'draft' | 'archived';

export interface ProductImage {
  url: string;
  alt: string;
  role: 'front' | 'back' | 'cutout' | 'detail';
}

export interface ProductVariant {
  sku: string;
  size: string;
  color: string;
  colorHex: string;
  stock: number;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  categoryId: string;
  categoryName: string;
  collectionId?: string;
  collectionName?: string;
  description: string;
  material: string;
  fit: string;
  sizeGuide: string;
  price: number;
  salePrice?: number;
  status: ProductStatus;
  showOnRail: boolean;
  featured: boolean;
  bestSelling: boolean;
  newArrival: boolean;
  images: ProductImage[];
  variants: ProductVariant[];
  createdAt?: string;
  updatedAt?: string;
}

export interface Category {
  id: string;
  slug: string;
  name: string;
  description?: string;
  imageUrl?: string;
  sortOrder: number;
  active: boolean;
}

export interface Collection {
  id: string;
  slug: string;
  name: string;
  season?: string;
  description?: string;
  bannerImage?: string;
  featured: boolean;
  sortOrder: number;
}

export interface MatchdayLook {
  id: string;
  title: string;
  subtitle?: string;
  modelFrontImage: string;
  modelBackImage?: string;
  productIds: string[];
  bundleDiscountPercent: number;
  active: boolean;
  sortOrder: number;
}

export interface Banner {
  id: string;
  text: string;
  linkUrl?: string;
  active: boolean;
  sortOrder: number;
}

export interface DeliveryZone {
  id: string;
  name: string;
  districts: string[];
  charge: number;
  estimatedDays: string;
}

export interface StoreSettings {
  brandName: string;
  logoUrl: string;
  faviconUrl: string;
  railKicker: string;
  railHeadline: string;
  looksHeadline: string;
  contactPhone: string;
  whatsappNumber: string;
  contactEmail: string;
  instagramUrl: string;
  facebookUrl: string;
  tiktokUrl: string;
  deliveryPolicy: string;
  returnPolicy: string;
  steadfastTrackingUrl: string;
  deliveryZones: DeliveryZone[];
  updatedAt?: string;
}

export interface CartItem {
  productId: string;
  slug: string;
  name: string;
  imageUrl: string;
  size: string;
  color: string;
  colorHex: string;
  sku: string;
  unitPrice: number;
  quantity: number;
  lookId?: string;
  lookDiscountPercent?: number;
}

export interface OrderLineItem {
  productId: string;
  name: string;
  imageUrl: string;
  size: string;
  color: string;
  sku: string;
  quantity: number;
  unitPrice: number;
}

export interface StatusHistoryEntry {
  status: OrderStatus;
  timestamp: string;
  note?: string;
}

export interface OrderRecord {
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
  items: OrderLineItem[];
  subtotal: number;
  discount: number;
  deliveryZoneName: string;
  deliveryCharge: number;
  total: number;
  paymentMethod: 'COD';
  paymentStatus: PaymentStatus;
  status: OrderStatus;
  statusHistory: StatusHistoryEntry[];
  steadfastTrackingId: string;
  internalNotes: string;
  createdAt: any;
  updatedAt: any;
}

export interface OrderTrackingRecord {
  lookupHash: string;
  emerexOrderId: string;
  status: OrderStatus;
  statusHistory: StatusHistoryEntry[];
  items: Array<{
    name: string;
    size: string;
    color: string;
    quantity: number;
    unitPrice: number;
    imageUrl?: string;
  }>;
  subtotal: number;
  discount: number;
  deliveryCharge: number;
  total: number;
  paymentMethod: 'COD';
  steadfastTrackingId?: string;
  updatedAt: any;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  phone?: string;
  whatsapp?: string;
  photoURL?: string;
  updatedAt?: any;
}

export interface SavedAddress {
  id: string;
  label: string;
  fullName: string;
  phone: string;
  district: string;
  city: string;
  address: string;
  postalCode?: string;
  isDefault?: boolean;
}

export interface LinkedOrderRef {
  lookupHash: string;
  emerexOrderId: string;
  linkedAt: any;
}

export type AppRoute =
  | { view: 'home' }
  | { view: 'shop'; category?: string; collection?: string; search?: string }
  | { view: 'product'; slug: string }
  | { view: 'cart' }
  | { view: 'checkout' }
  | { view: 'order-success'; orderId: string; phone?: string }
  | { view: 'track'; orderId?: string }
  | { view: 'account' }
  | { view: 'admin' };
