# Fizz & Brew Customer Website & Online Ordering — Design Spec

**Date:** 2026-12-04
**Status:** Draft (Pending User Review)
**Related Docs:** [CONTEXT.md](../../../CONTEXT.md), [Design Tokens & Motion](2026-12-04-website-design-tokens-and-motion.md), [ADR-0001](../../adr/0001-nextjs-website-workspace.md), [ADR-0002](../../adr/0002-online-orders-pending-approval.md)

---

## 1. Overview & Goals

Build the customer-facing **Fizz & Brew Brand Website & Online Ordering** experience as a new `website/` workspace in the monorepo. The website presents the cafe's brand (following the owner's Framer template / Figma design) and provides live, POS-synced menu browsing, guest checkout (`Pickup` and `Delivery`, `Pay at Counter` / `Cash on Delivery`), and live order tracking.

### Non-Goals (v1)
- Online payment gateways (Card / JazzCash / Easypaisa).
- Customer login/accounts or OTP verification.
- Online loyalty reward redemption (customers earn points by phone number; redemption remains in-store).
- Area/zone-based delivery fee tiers or minimum order thresholds.
- Customer self-cancellation on the tracking page.

---

## 2. Architecture & Monorepo Structure

- **`website/` (New Workspace):** Next.js (App Router) + TypeScript + Tailwind CSS. Deployed as its own Vercel project/domain, reading `NEXT_PUBLIC_API_URL` to talk to `backend/`.
- **`backend/` (Existing):** Express + Prisma + Neon PostgreSQL. Exposes public, rate-limited `/api/public/*` endpoints alongside the existing `GET /api/menu`. Never trusts client-submitted prices, tax rates, or totals.
- **`shared/` (Existing):** `@fizz-and-brew/shared` holds shared Zod schemas (`CreatePublicOrderSchema`) and enums (`OnlineFulfillmentType`) used by both `website/` and `backend/`.
- **`pos-frontend/` (Existing):** Gains online-order visibility (badge, alert, Accept/Reject, Out for Delivery action) and Admin settings for website ordering (flat delivery fee, coupon toggle, pause toggle, per-product `showOnWebsite` toggle).

---

## 3. Website Pages & User Flow

1. **Home (`/`) & Brand Pages (`/about`, `/contact`, `/legal`, `/404`)**
   - Styled and structured to match the Framer/Figma template (Hero, Featured Items, Cafe Story, Opening Hours, Location/Map, Footer). Template `/blog` and `/branch` pages are excluded (v1 YAGNI).
   - Featured items and menu links pull from live POS catalog data.
2. **Live Menu (`/menu`)**
   - Fetches live categories, products, variants, modifiers, and `imageUrl` from `GET /api/menu` (filtered to `showOnWebsite = true`).
   - Category tabs + search bar.
   - Unavailable items (`isAvailable = false`) are shown as "Sold Out" with disabled add buttons.
   - Selecting an item opens a **Variant & Modifier Modal** (size/variant selection + required/optional add-ons) before adding to cart.
3. **Cart Drawer**
   - Accessible from the top navbar across all pages; persisted in `localStorage`.
   - Supports quantity `+/-`, item removal, live subtotal + estimated tax display, and "Proceed to Checkout".
4. **Guest Checkout (`/checkout`)**
   - Checks `GET /api/public/config` to confirm online ordering is currently open (active `Shift` exists and not paused). If closed, displays a clear "Currently Closed for Online Orders" banner and disables submission.
   - **Fulfillment Toggle:** `Pickup` (`Pay at Counter`) or `Delivery` (`Cash on Delivery`).
   - **Guest Fields:** Name, Phone Number, and (for Delivery) Delivery Address + Delivery Notes.
   - **Promo Code:** Shown only when `websiteCouponsEnabled` is `true` in `GET /api/public/config`.
   - **Totals:** Subtotal, promo discount (if applied), POS `TaxConfig` tax, and Flat Delivery Fee (for Delivery).
   - **Submit:** Sends a client-generated UUID `idempotencyKey` to `POST /api/public/orders` to prevent duplicate orders on double-clicks or retries.
5. **Order Tracking (`/track` & `/track/[orderNumber]`)**
   - View-only status page polling `GET /api/public/orders/:orderNumber`, plus `/track` lookup by Order Number and a `localStorage`-saved **Recent Orders** list (supports tracking multiple consecutive orders).
   - Displays order number, fulfillment type, itemized summary, total, **"Order Again / Back to Menu"** CTA, and live progress:
     - Pickup: `Received` → `Preparing` → `Ready for Pickup` → `Completed`
     - Delivery: `Received` → `Preparing` → `Out for Delivery` → `Completed`
   - Includes a note with the cafe's phone number for any changes or cancellations.
   - Placing an order clears the cart, generates a fresh `idempotencyKey` for the next order, and saves the customer's Name/Phone/Address in `localStorage` for faster repeat checkout.

---

## 4. Data Model & Backend API

### 4.1 Prisma Schema Changes (`backend/prisma/schema.prisma`)
*(Per `AGENTS.md`, exact non-destructive `ALTER TABLE` SQL for Production Neon DB will be generated alongside this migration.)*

- **`Product`:**
  - `showOnWebsite Boolean @default(true)`
- **`ProductVariant`:**
  - `websitePrice Decimal? @db.Decimal(12, 2)` (optional override; when `null`, website uses `ProductVariant.price`)
- **`Order`:**
  - Make `createdByUserId` nullable (`String?`) so public `ONLINE` orders do not require a staff `User`.
  - `fulfillmentType OnlineFulfillmentType?` (`PICKUP` | `DELIVERY`)
  - `deliveryAddress String?`
  - `deliveryNotes String?`
  - `deliveryFee Decimal @default(0.0) @db.Decimal(12, 2)`
  - `idempotencyKey String? @unique`
  - `dispatchedAt DateTime?` (set when marked `Out for Delivery`)
- **Website / Online Ordering Config (new singleton table `WebsiteConfig`):**
  - `id String @id` (e.g., `'default'`)
  - `isPaused Boolean @default(false)`
  - `flatDeliveryFee Decimal @default(0.0) @db.Decimal(12, 2)`
  - `couponsEnabled Boolean @default(true)`
  - `cafePhone String?`
  - `updatedAt DateTime @updatedAt`

### 4.2 Public Endpoints
- `GET /api/menu` *(existing)* — Support `?channel=website` query param so `website/` receives a slim payload (only `showOnWebsite = true` items, omitting internal `costPrice` and recipe details).
- `GET /api/public/config` — Returns `{ isOpen, isPaused, flatDeliveryFee, couponsEnabled, taxConfig, cafePhone }`. `isOpen` is `true` only when an `OPEN` `Shift` exists AND `isPaused === false`.
- `POST /api/public/orders` — Rate-limited + strict Zod validation (`CreatePublicOrderSchema`, including valid phone format):
  1. Verifies `isOpen === true` (active shift + not paused; handles shift closing mid-checkout cleanly).
  2. Checks `idempotencyKey`; if already exists, returns the existing order summary idempotently.
  3. Re-fetches all `ProductVariant` and `Modifier` prices and `isAvailable` flags from DB; rejects if any item is unavailable or `showOnWebsite = false`.
  4. Validates optional `promoCode` if `couponsEnabled === true`.
  5. Computes `subtotal`, `discountAmount`, `taxAmount`, `deliveryFee`, and `grandTotal` server-side inside `prisma.$transaction`.
  6. Creates `Order` with `orderType: ONLINE`, `status: DRAFT` (Pending Approval), `shiftId: activeShift.id`, `createdByUserId: null`, and upserts `Customer` by phone number.
- `GET /api/public/orders/:orderNumber` — Returns sanitized status DTO (`orderNumber`, `status`, `fulfillmentType`, `isReady`, `dispatchedAt`, `paidAt`, `cancelReason`, `items`, `grandTotal`) with **no** full phone number, delivery address, or internal user/shift/cost data (customer privacy).

### 4.3 POS & Admin Additions
- **POS Dedicated "Online Orders" Tab:** A dedicated tab in `pos-frontend` with a live pending count badge, audio/visual alert for new `DRAFT` orders (plus >5 min pending highlight), and a quick **"Pause Online Orders"** toggle:
  - **Accept:** Punches the order (`DRAFT` → `PUNCHED`), triggers KOT & atomic recipe stock deduction.
  - **Reject/Cancel:** Cancels the order (`CANCELLED`) with a selectable polite reason (e.g., `Out of Delivery Range`, `Item Unavailable`, `Could Not Confirm`) shown on the tracking page.
  - **Out for Delivery:** Sets `dispatchedAt` on `Delivery` orders after preparation.
  - **Settle (`PAID`):** Collects `Pay at Counter` or `COD` cash, updates shift cash, and credits `Customer` loyalty points.
- **Shift Close Guard:** Warn cashier before closing a shift if any `ONLINE` `DRAFT` (Pending Approval) orders are still unresolved.
- **Admin Settings:** Controls for `Pause Online Orders`, `Flat Delivery Fee`, `Website Coupons On/Off`, `Cafe Phone`, per-product `Show on Website` toggle, and optional per-variant `Website Price` override.

---

## 5. Security, Resilience, Caching & Testing

- **Neon Free-Tier / Compute Protection (Edge & ISR Caching):**
  - **Static Brand Pages:** Home (`/`), About (`/about`), and Contact (`/contact`) are statically generated / cached on Vercel CDN (0 DB queries on visitor page views).
  - **Menu & Config Caching:** `GET /api/menu` and `GET /api/public/config` use short-TTL HTTP/ISR caching (`s-maxage=60, stale-while-revalidate=300` / Next.js `revalidate: 60`), with optional on-demand revalidation when Admin updates menu, availability, or website config. Checkout auto-reconciles cart prices/availability against live menu and performs a fresh server-side check on `POST /api/public/orders`.
  - **Image Optimization:** Next.js `<Image>` optimization for fast mobile loading.
  - **Smart Tracking Polling:** `/track/[orderNumber]` polls every 10–15 seconds only while the tab is visible and automatically stops polling once the order reaches a terminal state (`PAID` or `CANCELLED`).
- **Security:** Rate limiting on `POST /api/public/orders` and `GET /api/public/orders/:orderNumber`; strict Zod validation; zero trust in client prices; sanitized public responses (no PII/address leakage on tracking).
- **Resilience:** `prisma.$transaction` for order creation and inventory deduction; `idempotencyKey` prevents duplicate orders; `localStorage` preserves cart across reloads.
- **Framer / Figma Design & Mobile-First Responsiveness:**
  - **Reference Links:**
    - Remixed Framer URL: `https://resilient-enthusiasm-529685.framer.app/`
    - Original Framer Template: `https://coffee-gr8r.framer.website/`
    - Figma File: `https://www.figma.com/design/qXjCmAHAonbz9vrTWCaTk3/Coffee---Cafe-Shop-%E2%80%93-Restaurant---Food-Website-Template--Figma---Framer---Community-?node-id=1-2&t=YmEXcl8cBheAhJEk-1`
  - Match the Framer/Figma template's design tokens, motion graphics (`framer-motion` GPU-accelerated `transform`/`opacity` animations, including `CoffeeMotion` & `HeroRibbonTicker` equivalents), and mobile/tablet/desktop breakpoints.
  - Optimize for 95% mobile traffic: sticky bottom cart bar on `/menu`, bottom-sheet modals/cart drawer on small screens, `44px+` tap targets, `inputMode="tel"` for phone input, and zero horizontal overflow.
- **Testing:**
  - Backend Vitest suite covering: open/closed shift guard, server-side pricing/tax/delivery-fee math, coupon toggle enforcement, out-of-stock rejection, idempotency replay, reject reason, and sanitized tracking output.
  - Next.js TypeScript & production build check + responsive UI verification against the Framer/Figma template once provided.

