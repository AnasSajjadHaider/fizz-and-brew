# Fizz & Brew Customer Website & Online Ordering Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the customer-facing Fizz & Brew Next.js website (`website/`) with live POS-synced menu, guest checkout (Pickup & Delivery, COD / Pay at Counter), live order tracking, and corresponding `backend/` + `pos-frontend/` support.

**Architecture:** A new `website/` Next.js (App Router) workspace in the monorepo consumes public, rate-limited Express endpoints on `backend/` (`GET /api/menu?channel=website`, `GET /api/public/config`, `POST /api/public/orders`, `GET /api/public/orders/:orderNumber`) and shares Zod schemas/enums from `shared/`. Website browsing uses CDN/ISR caching (`revalidate: 60`) to protect Neon free-tier compute, while checkout and tracking enforce server-side pricing, atomic `prisma.$transaction` writes, and customer PII privacy.

**Tech Stack:** Next.js (App Router, TypeScript, Tailwind CSS), Express + Prisma + PostgreSQL (Neon), Zod (`@fizz-and-brew/shared`), Vitest + Supertest, React + Vite (`pos-frontend`).

**Spec:** [2026-12-04-fizz-and-brew-website-design.md](../specs/2026-12-04-fizz-and-brew-website-design.md)

## Global Constraints

- **No Bloat / YAGNI:** Only implement v1 scope from the spec (no online payment gateways, no customer login/OTP, no online loyalty redemption, no zone-based delivery tiers).
- **Concurrency & Idempotency:** `POST /api/public/orders` must use `prisma.$transaction` and enforce `idempotencyKey` uniqueness; `DRAFT` orders must not deduct recipe stock until Counter punches them (`PUNCHED`).
- **Server-Side Authority:** Never trust client prices, tax, discounts, or delivery fees; always recompute from DB inside `prisma.$transaction`.
- **Fast & Lightweight SQL (`sql-pro` / `sql-query-optimizer`):**
  - Explicit `select` projections only (never `SELECT *` / full-row fetches on public routes).
  - Zero N+1 queries: batch-fetch variants and modifiers with `WHERE id IN (...)` inside `POST /api/public/orders`.
  - Keep `prisma.$transaction` short and purely local DB work (use Neon pooled `DATABASE_URL`).
  - Use composite & partial PostgreSQL indexes for `GET /api/menu?channel=website`, `Online Orders` tab, and `orderNumber` / `idempotencyKey` lookups.
- **Production DB Safety (`AGENTS.md`):** Any `backend/prisma/schema.prisma` change must include exact non-destructive `ALTER TABLE` / `CREATE TABLE` SQL for Production Neon DB.
- **Git Discipline (`AGENTS.md`):** Never push to GitHub without explicit user instruction.

## Review Focus

1. **Shift closes while customer is on `/checkout`:** `POST /api/public/orders` must reject with `409` (`"Online ordering is currently closed"`) rather than creating an orphan order without an active shift — pinned to Task 4.
2. **Duplicate submit / double-tap on "Place Order":** Replaying the same `idempotencyKey` must return the existing order (`200`) without creating a second `Order` row — pinned to Task 4.
3. **Promo code submitted when `couponsEnabled = false`:** Backend must ignore/reject promo codes with `400` when website coupons are disabled in `WebsiteConfig` — pinned to Task 4.
4. **Customer PII exposure on `/track/[orderNumber]`:** `GET /api/public/orders/:orderNumber` must omit `customerPhone`, `deliveryAddress`, `createdByUserId`, `shiftId`, and item `costPrice` — pinned to Task 4.
5. **Stale cart with unavailable or hidden (`showOnWebsite = false`) item:** `POST /api/public/orders` must reject with `409` naming the unavailable item, and `/checkout` must reconcile cart against live menu before submit — pinned to Task 4 & Task 8.

---

### Task 1: Shared Enums & Zod Schemas (`@fizz-and-brew/shared`)

**Files:**
- Modify: `shared/src/enums.ts`
- Modify: `shared/src/schemas.ts`
- Test: `backend/tests/publicOrderSchema.test.ts`

**Interfaces:**
- Produces:
  - `OnlineFulfillmentType` (`'PICKUP' | 'DELIVERY'`) in `shared/src/enums.ts`
  - `CreatePublicOrderSchema`, `CreatePublicOrderInput`, `UpdateWebsiteConfigSchema`, `UpdateWebsiteConfigInput`, `RejectOnlineOrderSchema` in `shared/src/schemas.ts`

- [ ] **Step 1: Write the failing schema tests in `backend/tests/publicOrderSchema.test.ts`**

```ts
import { describe, it, expect } from 'vitest';
import {
  CreatePublicOrderSchema,
  UpdateWebsiteConfigSchema,
  OnlineFulfillmentType,
} from '@fizz-and-brew/shared';

describe('CreatePublicOrderSchema', () => {
  it('accepts valid PICKUP order without deliveryAddress', () => {
    const res = CreatePublicOrderSchema.safeParse({
      fulfillmentType: OnlineFulfillmentType.PICKUP,
      customerName: 'Ali Khan',
      customerPhone: '03001234567',
      idempotencyKey: '550e8400-e29b-41d4-a716-446655440000',
      items: [{ productVariantId: 'var-1', quantity: 1, modifierIds: [] }],
    });
    expect(res.success).toBe(true);
  });

  it('rejects DELIVERY order missing deliveryAddress', () => {
    const res = CreatePublicOrderSchema.safeParse({
      fulfillmentType: OnlineFulfillmentType.DELIVERY,
      customerName: 'Ali Khan',
      customerPhone: '03001234567',
      idempotencyKey: '550e8400-e29b-41d4-a716-446655440000',
      items: [{ productVariantId: 'var-1', quantity: 1, modifierIds: [] }],
    });
    expect(res.success).toBe(false);
  });

  it('rejects invalid phone format', () => {
    const res = CreatePublicOrderSchema.safeParse({
      fulfillmentType: OnlineFulfillmentType.PICKUP,
      customerName: 'Ali Khan',
      customerPhone: '123',
      idempotencyKey: '550e8400-e29b-41d4-a716-446655440000',
      items: [{ productVariantId: 'var-1', quantity: 1, modifierIds: [] }],
    });
    expect(res.success).toBe(false);
  });
});

describe('UpdateWebsiteConfigSchema', () => {
  it('rejects negative flatDeliveryFee', () => {
    const res = UpdateWebsiteConfigSchema.safeParse({
      isPaused: false,
      flatDeliveryFee: -10,
      couponsEnabled: true,
    });
    expect(res.success).toBe(false);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run backend/tests/publicOrderSchema.test.ts`
Expected: FAIL (`OnlineFulfillmentType` / `CreatePublicOrderSchema` not exported).

- [ ] **Step 3: Add `OnlineFulfillmentType` to `shared/src/enums.ts` and schemas to `shared/src/schemas.ts`**
  - `OnlineFulfillmentType = { PICKUP: 'PICKUP', DELIVERY: 'DELIVERY' } as const`
  - `CreatePublicOrderSchema`: validates `fulfillmentType`, `customerName` (trimmed, min 2, max 80), `customerPhone` (regex `/^(\+92|0)?3\d{9}$/` after stripping spaces/dashes), `deliveryAddress` (required when `DELIVERY`), `deliveryNotes` (optional max 250), `promoCode` (optional trimmed), `idempotencyKey` (uuid), `items` (min 1).
  - `UpdateWebsiteConfigSchema`: `{ isPaused: z.boolean(), flatDeliveryFee: z.number().nonnegative(), couponsEnabled: z.boolean(), cafePhone: z.string().trim().max(30).optional().nullable() }`.
  - `RejectOnlineOrderSchema`: `{ reason: z.string().trim().min(1).max(120) }`.

- [ ] **Step 4: Build `shared` and run test to verify it passes**

Run: `npm run build --workspace=shared && npx vitest run backend/tests/publicOrderSchema.test.ts`
Expected: PASS (4 tests).

- [ ] **Step 5: Commit**

```bash
git add shared/src/enums.ts shared/src/schemas.ts backend/tests/publicOrderSchema.test.ts
git commit -m "feat(shared): add online ordering enums and Zod schemas"
```

---

### Task 2: Prisma Schema & Production Neon Migration SQL

**Files:**
- Modify: `backend/prisma/schema.prisma`
- Create: `backend/prisma/migrations/manual_website_ordering.sql`

**Interfaces:**
- Produces:
  - `enum OnlineFulfillmentType { PICKUP DELIVERY }`
  - `Product.showOnWebsite Boolean @default(true)`
  - `ProductVariant.websitePrice Decimal? @db.Decimal(12, 2)`
  - `Order.createdByUserId String?` (nullable), `Order.fulfillmentType OnlineFulfillmentType?`, `Order.deliveryAddress String?`, `Order.deliveryNotes String?`, `Order.deliveryFee Decimal @default(0.0)`, `Order.idempotencyKey String? @unique`, `Order.dispatchedAt DateTime?`, `Order.cancelReason String?`
  - `model WebsiteConfig` (`id`, `isPaused`, `flatDeliveryFee`, `couponsEnabled`, `cafePhone`, `updatedAt`)

- [ ] **Step 1: Update `backend/prisma/schema.prisma` with the new enum, fields, indexes (`@@index([isActive, showOnWebsite, categoryId])` on `Product`, `@@index([orderType, status, createdAt(sort: Desc)])` on `Order`), and `WebsiteConfig` model**
- [ ] **Step 2: Write non-destructive `backend/prisma/migrations/manual_website_ordering.sql` for Neon SQL Editor** (including `CREATE INDEX IF NOT EXISTS idx_orders_online_draft ON "Order"("createdAt" DESC) WHERE "orderType" = 'ONLINE' AND "status" = 'DRAFT';` partial index, `CREATE TYPE IF NOT EXISTS`, `ALTER TABLE ... ADD COLUMN IF NOT EXISTS`, `ALTER COLUMN "createdByUserId" DROP NOT NULL`, `CREATE TABLE IF NOT EXISTS "WebsiteConfig"`, and `CREATE UNIQUE INDEX IF NOT EXISTS`).
- [ ] **Step 3: Generate Prisma client and push schema to dev DB**

Run: `npx prisma generate --schema=backend/prisma/schema.prisma && npx prisma db push --schema=backend/prisma/schema.prisma`
Expected: Prisma Client generated and schema in sync.

- [ ] **Step 4: Commit**

```bash
git add backend/prisma/schema.prisma backend/prisma/migrations/manual_website_ordering.sql
git commit -m "feat(db): add website ordering fields and WebsiteConfig model"
```

---

### Task 3: Slim Public Menu & Website Config Endpoints

**Files:**
- Modify: `backend/src/controllers/menuController.ts`
- Create: `backend/src/controllers/websiteController.ts`
- Modify: `backend/src/routes/api.ts`
- Test: `backend/tests/publicConfigAndMenu.test.ts`

**Interfaces:**
- Consumes: `UpdateWebsiteConfigSchema` (`shared`), `prisma`
- Produces:
  - `GET /api/menu?channel=website` (filters `showOnWebsite = true`, resolves variant price as `websitePrice ?? price`, omits `costPrice` & recipes, sets `Cache-Control: public, s-maxage=60, stale-while-revalidate=300`)
  - `GET /api/public/config` → `{ isOpen: boolean, isPaused: boolean, flatDeliveryFee: number, couponsEnabled: boolean, taxRate: number, taxEnabled: boolean, cafePhone: string | null }` (with `Cache-Control: public, s-maxage=30, stale-while-revalidate=120`)
  - `PUT /api/admin/website/config` (`SUPER_ADMIN` only)
  - `POST /api/admin/website/pause` (`COUNTER` | `SUPER_ADMIN`, toggles `isPaused`)

- [ ] **Step 1: Write failing tests in `backend/tests/publicConfigAndMenu.test.ts`**
  - Asserts `GET /api/menu?channel=website` excludes products with `showOnWebsite: false` and omits `costPrice`.
  - Asserts `GET /api/public/config` returns `isOpen: false` when no `OPEN` shift exists, `isOpen: true` when shift is open and `isPaused: false`, and `isOpen: false` when `isPaused: true`.
  - Asserts `PUT /api/admin/website/config` requires `SUPER_ADMIN` and updates `flatDeliveryFee` / `couponsEnabled`.
- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run backend/tests/publicConfigAndMenu.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement `?channel=website` in `menuController.ts`, create `websiteController.ts`, and register routes in `backend/src/routes/api.ts`**
- [ ] **Step 4: Run tests to verify pass**

Run: `npx vitest run backend/tests/publicConfigAndMenu.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add backend/src/controllers/menuController.ts backend/src/controllers/websiteController.ts backend/src/routes/api.ts backend/tests/publicConfigAndMenu.test.ts
git commit -m "feat(api): add slim public menu and website config endpoints"
```

---

### Task 4: Public Online Order Creation & Sanitized Tracking Endpoints

**Files:**
- Create: `backend/src/controllers/publicOrderController.ts`
- Modify: `backend/src/routes/api.ts`
- Modify: `backend/src/middleware/rateLimit.ts` (add `publicOrderRateLimiter` if not present)
- Test: `backend/tests/publicOrders.test.ts`

**Interfaces:**
- Consumes: `CreatePublicOrderSchema`, `OnlineFulfillmentType` (`shared`), `prisma`
- Produces:
  - `POST /api/public/orders` → `201` (or `200` on idempotency replay) returning `{ orderNumber, status, fulfillmentType, subtotal, discountAmount, taxAmount, deliveryFee, grandTotal, items }`
  - `GET /api/public/orders/:orderNumber` → `200` returning sanitized tracking DTO (`orderNumber`, `status`, `fulfillmentType`, `isReady`, `dispatchedAt`, `paidAt`, `cancelReason`, `items`, `grandTotal`, `createdAt`) — explicitly omitting `customerPhone`, `deliveryAddress`, `shiftId`, `createdByUserId`.

- [ ] **Step 1: Write failing tests in `backend/tests/publicOrders.test.ts`** covering all 5 Review Focus cases:
  1. Rejects with `409` when no `OPEN` shift exists or `isPaused = true`.
  2. Computes `subtotal`, `taxAmount`, `deliveryFee`, and `grandTotal` strictly from DB (ignores any client-manipulated fields), creates `Order` with `status: DRAFT`, `orderType: ONLINE`, `createdByUserId: null`, and upserts `Customer` by phone.
  3. Replaying same `idempotencyKey` returns `200` with the same `orderNumber` and creates no duplicate row.
  4. Rejects with `400` when `promoCode` is sent while `couponsEnabled = false`.
  5. Rejects with `409` when an item is `isAvailable = false` or `showOnWebsite = false`.
  6. `GET /api/public/orders/:orderNumber` omits `customerPhone`, `deliveryAddress`, `shiftId`, and `createdByUserId`.
- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run backend/tests/publicOrders.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement `createPublicOrder` and `getPublicOrderStatus` in `backend/src/controllers/publicOrderController.ts` and mount rate-limited routes in `backend/src/routes/api.ts`**
- [ ] **Step 4: Run tests to verify pass**

Run: `npx vitest run backend/tests/publicOrders.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add backend/src/controllers/publicOrderController.ts backend/src/routes/api.ts backend/src/middleware/rateLimit.ts backend/tests/publicOrders.test.ts
git commit -m "feat(api): add rate-limited public online order and tracking endpoints"
```

---

### Task 5: POS Backend Support for Online Order Lifecycle (`Out for Delivery`, `Reject Reason`, `Shift Close Guard`, `showOnWebsite`)

**Files:**
- Modify: `backend/src/controllers/orderController.ts`
- Modify: `backend/src/controllers/shiftController.ts`
- Modify: `backend/src/controllers/menuController.ts`
- Modify: `backend/src/routes/api.ts`
- Test: `backend/tests/onlineOrderPosLifecycle.test.ts`

**Interfaces:**
- Consumes: `RejectOnlineOrderSchema`, `prisma`
- Produces:
  - `POST /api/orders/:id/dispatch` (`COUNTER` | `SUPER_ADMIN`) — sets `dispatchedAt = new Date()` on `ONLINE` `DELIVERY` `PUNCHED` orders
  - `cancelOrder` accepts optional `reason` saved to `Order.cancelReason`
  - `closeShift` returns `409` if unresolved `ONLINE` `DRAFT` orders exist in the active shift (unless `force: true` is passed after confirmation)
  - `createProduct` / `updateProduct` accept `showOnWebsite?: boolean`

- [ ] **Step 1: Write failing tests in `backend/tests/onlineOrderPosLifecycle.test.ts`**
  - Tests `POST /api/orders/:id/dispatch` sets `dispatchedAt` on `DELIVERY` order and rejects `PICKUP` order.
  - Tests `POST /api/orders/:id/cancel` persists `cancelReason` visible on `GET /api/public/orders/:orderNumber`.
  - Tests `POST /api/shifts/close` warns/blocks when `ONLINE` `DRAFT` orders remain unresolved.
- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run backend/tests/onlineOrderPosLifecycle.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement `dispatchOrder`, `cancelReason` persistence, `closeShift` guard, and `showOnWebsite` product field**
- [ ] **Step 4: Run full backend test suite**

Run: `npm test`
Expected: All existing and new backend tests PASS.

- [ ] **Step 5: Commit**

```bash
git add backend/src/controllers/orderController.ts backend/src/controllers/shiftController.ts backend/src/controllers/menuController.ts backend/src/routes/api.ts backend/tests/onlineOrderPosLifecycle.test.ts
git commit -m "feat(pos-api): add online order dispatch, reject reason, and shift-close guard"
```

---

### Task 6: POS Frontend Updates (Dedicated Online Orders Tab & Admin Website Settings)

**Files:**
- Modify: `pos-frontend/src/types/...` (or shared types usage)
- Create / Modify: Dedicated **Online Orders** tab in `pos-frontend/src/` (live pending count badge, audio/visual alert, >5 min highlight, Accept/Punch button, Reject with reason modal, Out for Delivery button, Pause Online Orders toggle)
- Modify: Admin Menu / Settings views in `pos-frontend/src/` (`Show on Website` toggle per product, optional `Website Price` override per variant, `WebsiteConfig` settings: `flatDeliveryFee`, `couponsEnabled`, `isPaused`, `cafePhone`)
- Modify: Shift Close modal in `pos-frontend/src/` (handle unresolved online `DRAFT` orders warning)

- [ ] **Step 1: Inspect `pos-frontend/src/` navigation tabs, Active Orders, Shift Close, and Admin Menu/Settings components**
- [ ] **Step 2: Add dedicated `Online Orders` tab with live count badge, >5 min pending highlight, Accept, Reject-with-reason, Out for Delivery, and `Pause Online Orders` toggle**
- [ ] **Step 3: Add `WebsiteConfig` & per-product `showOnWebsite` controls in Admin and unresolved-online-order guard in Shift Close**
- [ ] **Step 4: Build `pos-frontend` to verify zero TypeScript/Vite errors**

Run: `npm run build --workspace=pos-frontend`
Expected: Clean build (`dist/` generated, exit code 0).

- [ ] **Step 5: Commit**

```bash
git add pos-frontend/
git commit -m "feat(pos-frontend): add online order management and website settings"
```

---

### Task 7: Scaffold `website/` Next.js Workspace & Design Token Mapping (Framer/Figma)

**Files:**
- Modify: `package.json` (add `"website"` to `workspaces`)
- Create: `website/package.json`
- Create: `website/tsconfig.json`
- Create: `website/next.config.ts` (configure `images.remotePatterns` for POS backend image URLs)
- Create: `website/tailwind.config.ts`
- Create: `website/src/app/layout.tsx`
- Create: `website/src/lib/api.ts` (typed fetchers for `GET /api/menu?channel=website`, `GET /api/public/config`, `POST /api/public/orders`, `GET /api/public/orders/:orderNumber`)
- Create: `website/src/context/CartContext.tsx` (`localStorage`-persisted cart with `reconcileWithMenu`)

- [ ] **Step 1: Initialize `website/` workspace with Next.js (App Router, TypeScript, Tailwind CSS) and link `@fizz-and-brew/shared`**
- [ ] **Step 2: Apply Framer/Figma design tokens (colors, fonts, spacing) to `website/tailwind.config.ts` and `website/src/app/layout.tsx`**
- [ ] **Step 3: Implement `website/src/lib/api.ts` and `website/src/context/CartContext.tsx`**
- [ ] **Step 4: Verify `website/` typechecks and builds**

Run: `npm run build --workspace=website`
Expected: Clean Next.js production build.

- [ ] **Step 5: Commit**

```bash
git add package.json website/
git commit -m "feat(website): scaffold Next.js workspace, API client, and cart context"
```

---

### Task 8: Brand Pages, Live Menu, Cart Drawer, Guest Checkout & Order Tracking (`website/`)

**Files:**
- Create: `website/src/app/page.tsx` (Home — mapped from Framer/Figma template + featured live items)
- Create: `website/src/app/about/page.tsx` & `website/src/app/contact/page.tsx` (if present in Framer/Figma template)
- Create: `website/src/app/menu/page.tsx` (ISR `revalidate = 60`, category tabs, search, Sold Out badges)
- Create: `website/src/components/ProductModal.tsx` (variant + required/optional modifier selection)
- Create: `website/src/components/CartDrawer.tsx` (slide-over cart)
- Create: `website/src/app/checkout/page.tsx` (Guest checkout: Pickup/Delivery, Name, Phone, Address — prefilled from `localStorage` on repeat orders — Promo code when enabled, Cart auto-reconcile, fresh `idempotencyKey` per order)
- Create: `website/src/app/track/page.tsx` (Order Number lookup + `localStorage` Recent Orders list) & `website/src/app/track/[orderNumber]/page.tsx` (12s visibility-aware polling, stops on `PAID`/`CANCELLED`, shows polite reject reason if cancelled, "Order More / Back to Menu" CTA)

- [ ] **Step 1: Build Home, About, and Contact pages matching the Framer/Figma layout**
- [ ] **Step 2: Build `/menu`, `ProductModal`, and `CartDrawer` wired to live `GET /api/menu?channel=website`**
- [ ] **Step 3: Build `/checkout` with `GET /api/public/config` open/closed guard, cart auto-reconcile, promo code toggle, and idempotent `POST /api/public/orders`**
- [ ] **Step 4: Build `/track/[orderNumber]` with visibility-aware polling**
- [ ] **Step 5: Verify `website/` production build and end-to-end flow in browser (desktop & mobile)**

Run: `npm run build --workspace=website`
Expected: Clean Next.js production build with zero errors.

- [ ] **Step 6: Commit**

```bash
git add website/
git commit -m "feat(website): implement brand pages, live menu, checkout, and order tracking"
```

