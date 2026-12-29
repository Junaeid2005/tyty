import { DeliveryZone, OrderRecord } from './types';

export const ADMIN_BOOTSTRAP_EMAIL = 'junaeidshohan@gmail.com';

export const BD_DISTRICTS: string[] = [
  'Dhaka', 'Gazipur', 'Narayanganj', 'Savar', 'Keraniganj',
  'Chattogram', 'Sylhet', 'Rajshahi', 'Khulna', 'Barishal',
  'Rangpur', 'Mymensingh', 'Cumilla', 'Bogura', 'Cox\'s Bazar',
  'Jessore', 'Tangail', 'Narsingdi', 'Brahmanbaria', 'Noakhali',
  'Feni', 'Pabna', 'Sirajganj', 'Dinajpur', 'Kushtia', 'Faridpur',
];

export function formatBDT(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `৳${safe.toLocaleString('en-US')}`;
}

export function normalizeBdPhone(raw: string): string {
  const digits = raw.replace(/[^\d]/g, '');
  if (digits.startsWith('8801') && digits.length === 13) {
    return `0${digits.slice(3)}`;
  }
  if (digits.startsWith('1') && digits.length === 10) {
    return `0${digits}`;
  }
  return digits;
}

export function getPhoneLast10(raw: string): string {
  const normalized = normalizeBdPhone(raw);
  return normalized.length >= 10 ? normalized.slice(-10) : normalized;
}

export function isValidBdPhone(raw: string): boolean {
  const normalized = normalizeBdPhone(raw);
  return /^01[3-9][0-9]{8}$/.test(normalized);
}

export function formatWhatsappNumber(raw: string): string {
  const normalized = normalizeBdPhone(raw);
  if (/^01[3-9][0-9]{8}$/.test(normalized)) {
    return `88${normalized}`;
  }
  return raw.replace(/[^\d]/g, '');
}

export async function computeTrackingHash(emerexOrderId: string, phone: string): Promise<string> {
  const cleanOrderId = emerexOrderId.trim().toUpperCase();
  const last10 = getPhoneLast10(phone);
  const input = `${cleanOrderId}:${last10}`;
  const encoder = new TextEncoder();
  const data = encoder.encode(input);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function resolveDeliveryZone(district: string, zones: DeliveryZone[]): DeliveryZone {
  const lower = district.trim().toLowerCase();
  for (const zone of zones) {
    if (zone.districts.some((d) => d.toLowerCase() === lower)) {
      return zone;
    }
  }
  return zones[zones.length - 1] || {
    id: 'outside-dhaka',
    name: 'Outside Dhaka',
    districts: [],
    charge: 130,
    estimatedDays: '3–5 business days',
  };
}

export function sanitizeSlug(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '') || `item-${Date.now()}`;
}

export function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function getEffectivePrice(price: number, salePrice?: number): number {
  if (typeof salePrice === 'number' && salePrice > 0 && salePrice < price) {
    return Math.round(salePrice);
  }
  return Math.round(price);
}

export function buildWhatsappConfirmationUrl(order: OrderRecord, trackingUrlBase?: string): string {
  const phone = formatWhatsappNumber(order.whatsapp || order.phone);
  const itemsText = order.items
    .map((i) => `${i.name} (${i.size}${i.color ? `, ${i.color}` : ''}) x${i.quantity}`)
    .join(', ');
  const message =
    `Hello ${order.customerName}, your Emerex order has been confirmed!\n\n` +
    `Order ID: ${order.emerexOrderId}\n` +
    `Items: ${itemsText}\n` +
    `Total: ${formatBDT(order.total)}\n\n` +
    `You can track your order on our website using your order ID and phone number.` +
    (trackingUrlBase ? `\n${trackingUrlBase}/track?id=${encodeURIComponent(order.emerexOrderId)}` : '') +
    `\n\nThank you for shopping with Emerex!`;
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}

export function buildWhatsappCourierUrl(order: OrderRecord, steadfastUrl: string): string {
  const phone = formatWhatsappNumber(order.whatsapp || order.phone);
  const cleanTrackUrl = steadfastUrl || 'https://steadfast.com.bd/track';
  const message =
    `Hello ${order.customerName}, great news — your Emerex order has been handed to Steadfast Courier!\n\n` +
    `Emerex Order ID: ${order.emerexOrderId}\n` +
    `Steadfast Tracking ID: ${order.steadfastTrackingId}\n` +
    `Track your parcel: ${cleanTrackUrl}\n\n` +
    `Amount to pay on delivery (COD): ${formatBDT(order.total)}\n` +
    `Thank you for shopping with Emerex!`;
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}

export function generateIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `emx-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

export function isSafeHttpOrRelativeUrl(url?: string): boolean {
  if (!url) return false;
  if (url.startsWith('/') && !url.startsWith('//')) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function formatDateTime(ts: any): string {
  if (!ts) return '';
  try {
    if (typeof ts.toDate === 'function') {
      return ts.toDate().toLocaleString('en-BD', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    }
    const d = new Date(ts);
    if (Number.isNaN(d.getTime())) return String(ts);
    return d.toLocaleString('en-BD', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}
