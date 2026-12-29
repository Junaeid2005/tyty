# EMEREX — Full-Stack Sportswear Store & Interactive Showroom

Mobile-first sportswear e-commerce storefront, interactive showroom (**The Jersey Rail** & **The Matchday Looks**), guest checkout, rate-limited order tracking, optional customer accounts, and a protected `/admin` management portal built with React, TypeScript, Tailwind CSS v4, Express, and Firebase (Authentication, Cloud Firestore, Firebase Storage).

## Project Structure

- `server.ts` — Express server with Vite middleware (dev) / static `dist/` serving (prod), authoritative order validation & ID generation (`/api/orders/prepare`), rate-limited guest order tracking (`/api/orders/track`), and Steadfast integration status (`/api/integrations/steadfast`).
- `firestore.rules` — Hardened Firestore rules enforcing admin-only catalog/settings writes, strict PII isolation on `orders` and `users`, and hash-gated PII-free `order_tracking` reads.
- `storage.rules` — Firebase Storage rules for `products/`, `categories/`, `looks/`, `banners/`, and `branding/`.
- `firestore.indexes.json` — Required composite indexes for order and catalog queries.
- `firebase-blueprint.json` — Schema blueprint describing every Firestore entity and collection path.
- `src/lib/firebase.ts` — Firebase initialization using the explicit `firestoreDatabaseId` from `firebase-applet-config.json`.
- `src/lib/firestoreService.ts` — Data access layer for catalog, atomic checkout persistence, admin fulfillment, customer accounts, and Storage uploads.
- `src/lib/storeContext.tsx` — Global state for catalog, cart (`localStorage`), Firebase Auth, history-based routing, reduced motion, and bag-fly animation.
- `src/components/` — `JerseyRail.tsx`, `MatchdayLooks.tsx`, `Navbar.tsx`, `Footer.tsx`, `SafeImage.tsx`, `ErrorBoundary.tsx`, and `admin/*` tabs.
- `src/pages/` — `HomePage.tsx`, `ShopPage.tsx`, `ProductPage.tsx`, `CartPage.tsx`, `CheckoutPage.tsx`, `OrderSuccessPage.tsx`, `TrackOrderPage.tsx`, `AccountPage.tsx`, `AdminPage.tsx`.

## Firestore Collections

- `products`, `categories`, `collections`, `looks`, `banners`, `settings`
- `orders` (PII-protected; guest create validated; owner/admin read; admin update)
- `order_tracking` (PII-free projection keyed by `SHA-256(emerexOrderId:phoneLast10)`; `get` only, `list` blocked)
- `users`, `users/{uid}/addresses`, `users/{uid}/linked_orders`
- `admins` (server-verified admin membership records)

## Environment Variables

See `.env.example`:
- `GEMINI_API_KEY` — optional platform secret
- `APP_URL` — hosting base URL
- `STEADFAST_API_KEY`, `STEADFAST_SECRET_KEY`, `STEADFAST_BASE_URL` — **not active yet**; optional placeholders for future Steadfast API automation. Currently, orders are submitted manually to Steadfast and tracking IDs are entered in `/admin`.

## Admin Setup

1. Open `/admin` and click **Sign in with Google**.
2. Sign in with the verified bootstrap owner account (`junaeidshohan@gmail.com`).
3. On first visit, click **Seed Sample Catalog** in `/admin` to populate Firestore with the sample jerseys, shorts, training kit, categories, collections, Matchday Looks, banner, and default settings (delivery zones & Steadfast tracking URL).
4. To grant another administrator access, add their Firebase Auth `uid`, `email`, and `role: "admin"` to the `admins` collection in Firestore.

## Important Security & Deployment Notes

- Firestore rules have been deployed for this project; please review and harden `firestore.rules` and `storage.rules` before sharing broadly.
- Deploy `storage.rules` and `firestore.indexes.json` from the Firebase CLI or console if you enable file uploads from `/admin`:
  ```bash
  firebase deploy --only firestore:rules,firestore:indexes,storage
  ```
- Build & run:
  ```bash
  npm run build
  npm run start
  ```
