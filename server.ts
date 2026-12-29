import crypto from 'crypto';
import dotenv from 'dotenv';
import express, { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface FirebaseWebConfig {
  projectId: string;
  firestoreDatabaseId: string;
  apiKey: string;
}

function loadFirebaseConfig(): FirebaseWebConfig | null {
  try {
    const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
    if (!fs.existsSync(configPath)) return null;
    const raw = fs.readFileSync(configPath, 'utf-8');
    const parsed = JSON.parse(raw);
    if (parsed?.projectId && parsed?.firestoreDatabaseId) {
      return {
        projectId: String(parsed.projectId),
        firestoreDatabaseId: String(parsed.firestoreDatabaseId),
        apiKey: String(parsed.apiKey || ''),
      };
    }
  } catch {
    return null;
  }
  return null;
}

const fbConfig = loadFirebaseConfig();

// =========================================================================
// Helpers: Validation, Hashing, Rate Limiting, Idempotency
// =========================================================================
function normalizeBdPhone(raw: string): string {
  const digits = String(raw || '').replace(/[^\d]/g, '');
  if (digits.startsWith('8801') && digits.length === 13) return `0${digits.slice(3)}`;
  if (digits.startsWith('1') && digits.length === 10) return `0${digits}`;
  return digits;
}

function isValidBdPhone(raw: string): boolean {
  return /^01[3-9][0-9]{8}$/.test(normalizeBdPhone(raw));
}

function getPhoneLast10(raw: string): string {
  const n = normalizeBdPhone(raw);
  return n.length >= 10 ? n.slice(-10) : n;
}

function computeLookupHash(emerexOrderId: string, phone: string): string {
  const input = `${emerexOrderId.trim().toUpperCase()}:${getPhoneLast10(phone)}`;
  return crypto.createHash('sha256').update(input).digest('hex');
}

function generateEmerexOrderId(): string {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(4);
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += alphabet[bytes[i] % alphabet.length];
  }
  return `EMX-${y}${m}${d}-${suffix}`;
}

function sanitizeText(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

// Simple bounded in-memory sliding window rate limiter
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const bucket = rateBuckets.get(key);
  if (!bucket || now > bucket.resetAt) {
    if (rateBuckets.size > 5000) {
      for (const [k, v] of rateBuckets.entries()) {
        if (now > v.resetAt) rateBuckets.delete(k);
      }
    }
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (bucket.count >= maxRequests) return false;
  bucket.count += 1;
  return true;
}

// Idempotency cache for duplicate checkout taps/retries (24h TTL)
interface PreparedOrderReceipt {
  id: string;
  emerexOrderId: string;
  lookupHash: string;
  subtotal: number;
  discount: number;
  deliveryZoneName: string;
  deliveryCharge: number;
  total: number;
  items: Array<{
    productId: string;
    name: string;
    imageUrl: string;
    size: string;
    color: string;
    sku: string;
    quantity: number;
    unitPrice: number;
  }>;
  expiresAt: number;
}
const idempotencyCache = new Map<string, PreparedOrderReceipt>();

// Firestore REST value decoder for public catalog & exact-hash tracking GET
function fromFirestoreValue(val: any): any {
  if (!val || typeof val !== 'object') return null;
  if ('stringValue' in val) return val.stringValue;
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('booleanValue' in val) return Boolean(val.booleanValue);
  if ('timestampValue' in val) return val.timestampValue;
  if ('nullValue' in val) return null;
  if ('arrayValue' in val) {
    return (val.arrayValue?.values || []).map(fromFirestoreValue);
  }
  if ('mapValue' in val) {
    const out: Record<string, any> = {};
    const fields = val.mapValue?.fields || {};
    for (const key of Object.keys(fields)) {
      out[key] = fromFirestoreValue(fields[key]);
    }
    return out;
  }
  return null;
}

async function fetchFirestorePublicDoc(collectionPath: string, docId: string): Promise<Record<string, any> | null> {
  if (!fbConfig) return null;
  const safeCollection = encodeURIComponent(collectionPath);
  const safeId = encodeURIComponent(docId);
  if (!/^[a-zA-Z0-9_\-]+$/.test(docId)) return null;
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(fbConfig.projectId)}/databases/${encodeURIComponent(fbConfig.firestoreDatabaseId)}/documents/${safeCollection}/${safeId}`;
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return null;
    const json: any = await res.json();
    if (!json?.fields) return null;
    const out: Record<string, any> = {};
    for (const key of Object.keys(json.fields)) {
      out[key] = fromFirestoreValue(json.fields[key]);
    }
    return out;
  } catch {
    return null;
  }
}

const DEFAULT_ZONES = [
  { id: 'inside-dhaka', name: 'Inside Dhaka', districts: ['Dhaka'], charge: 70 },
  {
    id: 'dhaka-suburbs',
    name: 'Dhaka Suburbs',
    districts: ['Gazipur', 'Narayanganj', 'Savar', 'Keraniganj'],
    charge: 100,
  },
  { id: 'outside-dhaka', name: 'Outside Dhaka (Nationwide)', districts: [], charge: 130 },
];

function resolveZone(district: string, zones: Array<{ name: string; districts?: string[]; charge: number }>) {
  const lower = district.trim().toLowerCase();
  for (const z of zones) {
    if (Array.isArray(z.districts) && z.districts.some((d) => String(d).toLowerCase() === lower)) {
      return { name: String(z.name), charge: Number(z.charge) || 0 };
    }
  }
  const fallback = zones[zones.length - 1] || DEFAULT_ZONES[2];
  return { name: String(fallback.name), charge: Number(fallback.charge) || 130 };
}

function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || 'unknown';
}

async function createServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, service: 'emerex' });
  });

  app.get('/api/integrations/steadfast', (_req: Request, res: Response) => {
    const hasKeys = Boolean(process.env.STEADFAST_API_KEY && process.env.STEADFAST_SECRET_KEY);
    res.json({
      configured: hasKeys,
      mode: hasKeys ? 'api_ready' : 'manual',
      trackingUrl: 'https://steadfast.com.bd/track',
      note: hasKeys
        ? 'Steadfast API credentials detected on server.'
        : 'Manual Steadfast courier submission is active. Admin enters tracking IDs after parcel handover.',
    });
  });

  // Authoritative checkout validation, price/stock verification, idempotency & order ID generation
  app.post('/api/orders/prepare', async (req: Request, res: Response) => {
    try {
      const ip = getClientIp(req);
      if (!checkRateLimit(`checkout:${ip}`, 15, 5 * 60 * 1000)) {
        res.status(429).json({ error: 'Too many checkout attempts. Please wait a few minutes.' });
        return;
      }

      const body = req.body || {};
      const idempotencyKey = sanitizeText(body.idempotencyKey, 80);
      if (idempotencyKey.length < 8) {
        res.status(400).json({ error: 'Missing valid idempotency key.' });
        return;
      }

      // Return previously prepared receipt on retries/double-taps
      const existing = idempotencyCache.get(idempotencyKey);
      if (existing && Date.now() < existing.expiresAt) {
        res.json({ ok: true, duplicate: true, receipt: existing });
        return;
      }

      const customerName = sanitizeText(body.customerName, 120);
      const phone = normalizeBdPhone(body.phone);
      const whatsapp = body.whatsapp ? normalizeBdPhone(body.whatsapp) : '';
      const district = sanitizeText(body.district, 80);
      const city = sanitizeText(body.city, 100);
      const address = sanitizeText(body.address, 400);
      const rawItems = Array.isArray(body.items) ? body.items : [];

      if (customerName.length < 2) {
        res.status(400).json({ error: 'Please enter your full name.' });
        return;
      }
      if (!isValidBdPhone(phone)) {
        res.status(400).json({ error: 'Please enter a valid Bangladesh mobile number (e.g., 017XXXXXXXX).' });
        return;
      }
      if (whatsapp && !isValidBdPhone(whatsapp)) {
        res.status(400).json({ error: 'Please enter a valid WhatsApp number or leave it blank.' });
        return;
      }
      if (district.length < 2 || city.length < 2 || address.length < 5) {
        res.status(400).json({ error: 'Please complete your district, city/area, and full delivery address.' });
        return;
      }
      if (rawItems.length < 1 || rawItems.length > 50) {
        res.status(400).json({ error: 'Your cart must contain between 1 and 50 items.' });
        return;
      }

      // Fetch authoritative settings for delivery zone charges
      const settingsDoc = await fetchFirestorePublicDoc('settings', 'store');
      const zones =
        settingsDoc && Array.isArray(settingsDoc.deliveryZones) && settingsDoc.deliveryZones.length > 0
          ? settingsDoc.deliveryZones
          : DEFAULT_ZONES;
      const zone = resolveZone(district, zones);

      // Re-verify each item price & variant stock against live Firestore catalog docs
      const verifiedItems: PreparedOrderReceipt['items'] = [];
      const changes: string[] = [];
      let subtotal = 0;
      let discount = 0;

      for (const item of rawItems) {
        const productId = sanitizeText(item?.productId, 128);
        const sku = sanitizeText(item?.sku, 80);
        const size = sanitizeText(item?.size, 32);
        const color = sanitizeText(item?.color, 40);
        const quantity = Math.floor(Number(item?.quantity));
        const clientPrice = Math.round(Number(item?.unitPrice));
        const lookDiscountPercent = Math.min(50, Math.max(0, Number(item?.lookDiscountPercent || 0)));

        if (!productId || !Number.isFinite(quantity) || quantity < 1 || quantity > 50) {
          res.status(400).json({ error: 'Invalid item or quantity in cart.' });
          return;
        }

        const prodDoc = await fetchFirestorePublicDoc('products', productId);
        let unitPrice = clientPrice > 0 ? clientPrice : 0;
        let name = sanitizeText(item?.name, 140);
        let imageUrl = sanitizeText(item?.imageUrl, 600);

        if (prodDoc) {
          if (prodDoc.status !== 'published') {
            changes.push(`${prodDoc.name || name} is no longer available.`);
            continue;
          }
          name = String(prodDoc.name || name).slice(0, 140);
          const regular = Number(prodDoc.price) || 0;
          const sale = Number(prodDoc.salePrice) || 0;
          unitPrice = sale > 0 && sale < regular ? Math.round(sale) : Math.round(regular);

          if (clientPrice > 0 && clientPrice !== unitPrice) {
            changes.push(`${name} price updated from ৳${clientPrice} to ৳${unitPrice}.`);
          }

          if (Array.isArray(prodDoc.variants) && prodDoc.variants.length > 0) {
            const matchedVariant = prodDoc.variants.find(
              (v: any) =>
                (sku && String(v.sku) === sku) ||
                (String(v.size) === size && (!color || String(v.color) === color))
            );
            if (!matchedVariant) {
              changes.push(`${name} (${size}${color ? `, ${color}` : ''}) variant is unavailable.`);
              continue;
            }
            const availableStock = Number(matchedVariant.stock) || 0;
            if (availableStock <= 0) {
              changes.push(`${name} (${size}) is currently out of stock.`);
              continue;
            }
            if (quantity > availableStock) {
              changes.push(`${name} (${size}) only has ${availableStock} left in stock.`);
              continue;
            }
          }

          if (Array.isArray(prodDoc.images) && prodDoc.images[0]?.url) {
            imageUrl = String(prodDoc.images[0].url).slice(0, 600);
          }
        }

        if (unitPrice <= 0) {
          res.status(400).json({ error: `Unable to verify price for ${name || 'cart item'}.` });
          return;
        }

        const lineSubtotal = unitPrice * quantity;
        subtotal += lineSubtotal;
        if (lookDiscountPercent > 0) {
          discount += Math.round((lineSubtotal * lookDiscountPercent) / 100);
        }

        verifiedItems.push({
          productId,
          name: name || 'Emerex Product',
          imageUrl: imageUrl.startsWith('/') || imageUrl.startsWith('https://') || imageUrl.startsWith('http://') ? imageUrl : '',
          size: size || 'Standard',
          color: color || 'Default',
          sku: sku || `${productId}-${size}`,
          quantity,
          unitPrice,
        });
      }

      if (changes.length > 0) {
        res.status(409).json({
          error: 'Some items in your cart changed before order placement. Please review them below.',
          code: 'CART_CHANGED',
          changes,
        });
        return;
      }

      if (verifiedItems.length === 0) {
        res.status(400).json({ error: 'No valid purchasable items found.' });
        return;
      }

      const deliveryCharge = Math.max(0, Math.round(zone.charge));
      const total = Math.max(1, subtotal - discount + deliveryCharge);
      const emerexOrderId = generateEmerexOrderId();
      const lookupHash = computeLookupHash(emerexOrderId, phone);

      const receipt: PreparedOrderReceipt = {
        id: emerexOrderId,
        emerexOrderId,
        lookupHash,
        subtotal,
        discount,
        deliveryZoneName: zone.name,
        deliveryCharge,
        total,
        items: verifiedItems,
        expiresAt: Date.now() + 24 * 60 * 60 * 1000,
      };

      if (idempotencyCache.size > 5000) {
        const now = Date.now();
        for (const [k, v] of idempotencyCache.entries()) {
          if (now > v.expiresAt) idempotencyCache.delete(k);
        }
      }
      idempotencyCache.set(idempotencyKey, receipt);

      res.json({ ok: true, duplicate: false, receipt });
    } catch (err) {
      console.error('Order prepare error:', err);
      res.status(500).json({ error: 'Could not validate order. Please try again.' });
    }
  });

  // Rate-limited guest order tracking verification (PII-free lookupHash GET only)
  app.post('/api/orders/track', async (req: Request, res: Response) => {
    try {
      const ip = getClientIp(req);
      if (!checkRateLimit(`track:${ip}`, 15, 5 * 60 * 1000)) {
        res.status(429).json({
          error: 'Too many tracking attempts. Please wait 5 minutes before trying again.',
        });
        return;
      }

      const rawOrderId = sanitizeText(req.body?.orderId, 40).toUpperCase();
      const rawPhone = sanitizeText(req.body?.phone, 24);

      if (!/^EMX-[0-9]{8}-[A-Z0-9]{4,8}$/.test(rawOrderId)) {
        res.status(400).json({ error: 'Please enter a valid Emerex Order ID (e.g., EMX-20261229-8F4K).' });
        return;
      }
      if (!isValidBdPhone(rawPhone)) {
        res.status(400).json({ error: 'Please enter the Bangladesh mobile number used for this order.' });
        return;
      }

      const lookupHash = computeLookupHash(rawOrderId, rawPhone);
      const docData = await fetchFirestorePublicDoc('order_tracking', lookupHash);

      if (!docData) {
        res.status(404).json({
          error: 'No order matched that Order ID and phone number. Please double-check both details.',
        });
        return;
      }

      // Explicitly return ONLY PII-free fields
      res.json({
        ok: true,
        tracking: {
          lookupHash: docData.lookupHash || lookupHash,
          emerexOrderId: docData.emerexOrderId,
          status: docData.status,
          statusHistory: Array.isArray(docData.statusHistory) ? docData.statusHistory : [],
          items: Array.isArray(docData.items)
            ? docData.items.map((item: any) => ({
                name: String(item.name || ''),
                size: String(item.size || ''),
                color: String(item.color || ''),
                quantity: Number(item.quantity) || 1,
                unitPrice: Number(item.unitPrice) || 0,
                imageUrl: String(item.imageUrl || ''),
              }))
            : [],
          subtotal: Number(docData.subtotal) || 0,
          discount: Number(docData.discount) || 0,
          deliveryCharge: Number(docData.deliveryCharge) || 0,
          total: Number(docData.total) || 0,
          paymentMethod: docData.paymentMethod || 'COD',
          steadfastTrackingId: String(docData.steadfastTrackingId || ''),
          updatedAt: docData.updatedAt || null,
        },
      });
    } catch (err) {
      console.error('Order tracking error:', err);
      res.status(500).json({ error: 'Unable to check order status right now. Please try again.' });
    }
  });

  // Mount Vite middleware in dev, or serve static dist/ in production
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Emerex server running on http://localhost:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start Emerex server:', err);
  process.exit(1);
});
