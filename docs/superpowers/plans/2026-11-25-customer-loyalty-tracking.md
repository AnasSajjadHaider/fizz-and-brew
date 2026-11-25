# Customer Loyalty Tracking Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build an end-to-end Customer Loyalty Tracking system keyed by unique phone number, with configurable Target & Prize in the Admin Coupons page, live customer search + order-number history, POS cart phone/name lookup with `X / Target` progress, and a Congratulations popup + automatic reset on the target order's completion.

**Architecture:** Store loyalty configuration (`targetOrders`, `prizeName`, `isEnabled`) in a singleton `LoyaltyConfig` table and track `loyaltyPoints` + `rewardsRedeemed` on `Customer`. Award/reset `loyaltyPoints` atomically inside `collectPayment`'s `prisma.$transaction` when a `PAID` order completes. Expose lookup and admin CRUD endpoints under `/api/loyalty` and `/api/customers`, then integrate into `CouponsTab.tsx` (Admin) and `OrderReceiptPanel.tsx` + `CashierPOS.tsx` (POS).

**Tech Stack:** TypeScript, Prisma (PostgreSQL), Express, Zod, React, Tailwind CSS, Vitest, Supertest.

**Spec:** User requirements gathered via `/grill-me` (2026-11-25).

## Global Constraints
- Phone number is the customer's unique identity (`Customer.phone @unique`); normalize trimmed digits/string before lookup/save.
- Only `PAID` orders increment or reset `loyaltyPoints` (inside `prisma.$transaction` in `collectPayment`).
- When `customer.loyaltyPoints >= targetOrders - 1` (e.g., `4 / 5`), entering that customer's phone in POS triggers a **Congratulations** popup with the configured `prizeName`, and paying that order resets `loyaltyPoints` to `0` and increments `rewardsRedeemed` by `1`.
- Admin manages Loyalty Settings (`targetOrders`, `prizeName`) and views/searches Customers (total count, `loyaltyPoints / targetOrders`, `totalVisits`, and list of `invoiceNumber`s like `FB-1001`) directly on the **Coupons** tab (`CouponsTab.tsx`).
- Hyper-simple UI: minimal text, 1–2 word max on buttons, zero clutter.

## Review Focus
- Concurrent `collectPayment` calls for the same customer must not drift `loyaltyPoints` or double-reset; atomic `tx.customer.update` inside `prisma.$transaction` prevents drift.
- Entering a phone number with spaces or dashes (e.g. `0300 1234567` vs `03001234567`) must normalize consistently so the same customer is always matched.
- If `Customer` has `0` orders or `targetOrders` is lowered by Admin below existing `loyaltyPoints` (e.g., `7` points when target changed from `10` to `5`), `loyaltyPoints >= targetOrders - 1` still triggers completion cleanly and resets to `0` on payment.
- Deleting/cancelling an unpaid `DRAFT`/`PUNCHED` order must never award or reset loyalty points.
- Searching by partial phone or name in Admin Coupons tab must return matching customers with their `invoiceNumber` array without N+1 query crashes.

---

### Task 1: Schema & Shared Types (`LoyaltyConfig` + `Customer.loyaltyPoints`)

**Files:**
- Modify: `backend/prisma/schema.prisma:237-247`
- Modify: `shared/src/schemas.ts:145-165`
- Modify: `shared/src/types.ts:165-185`
- Test: `backend/tests/loyalty.test.ts`

**Interfaces:**
- Produces:
  - Prisma `Customer.loyaltyPoints: Int @default(0)`, `Customer.rewardsRedeemed: Int @default(0)`
  - Prisma `LoyaltyConfig` (`id: String @id`, `targetOrders: Int @default(5)`, `prizeName: String @default("Free Coffee")`, `isEnabled: Boolean @default(true)`)
  - `UpdateLoyaltyConfigSchema` in `shared/src/schemas.ts`
  - `LoyaltyConfigDTO`, `CustomerLoyaltyDTO` in `shared/src/types.ts`

- [ ] **Step 1: Update `backend/prisma/schema.prisma`**
  - Add `loyaltyPoints Int @default(0)` and `rewardsRedeemed Int @default(0)` to `Customer`.
  - Add `model LoyaltyConfig { id String @id; targetOrders Int @default(5); prizeName String @default("Free Coffee"); isEnabled Boolean @default(true); updatedAt DateTime @updatedAt }`.
- [ ] **Step 2: Add Zod schema & DTOs in `shared/src/schemas.ts` and `shared/src/types.ts`**
  - `UpdateLoyaltyConfigSchema = z.object({ targetOrders: z.number().int().min(1).max(100), prizeName: z.string().min(1).max(80), isEnabled: z.boolean().optional() })`
  - Export `LoyaltyConfigDTO` and `CustomerLoyaltyDTO` (`id`, `name`, `phone`, `totalVisits`, `loyaltyPoints`, `rewardsRedeemed`, `invoiceNumbers: string[]`).
- [ ] **Step 3: Sync DB & regenerate Prisma Client**
  - Run: `node node_modules/prisma/build/index.js db push --schema=backend/prisma/schema.prisma && node node_modules/prisma/build/index.js generate --schema=backend/prisma/schema.prisma`
  - Expected: `Your database is now in sync` + `Generated Prisma Client`.

---

### Task 2: Backend Loyalty Service, Controller & `collectPayment` Integration

**Files:**
- Create: `backend/src/controllers/loyaltyController.ts`
- Modify: `backend/src/controllers/orderController.ts:175-205,270-315`
- Modify: `backend/src/routes/api.ts:95-115`
- Test: `backend/tests/loyalty.test.ts`

**Interfaces:**
- Consumes: `UpdateLoyaltyConfigSchema`, `LoyaltyConfig`, `Customer`
- Produces:
  - `GET /api/loyalty/config` (`requireAuth`) → `{ config: LoyaltyConfigDTO }`
  - `PUT /api/loyalty/config` (`requireAuth`, `SUPER_ADMIN`) → `{ config: LoyaltyConfigDTO }`
  - `GET /api/customers?search=...` (`requireAuth`) → `{ totalCustomers: number, targetOrders: number, prizeName: string, customers: CustomerLoyaltyDTO[] }`
  - `GET /api/customers/lookup?phone=...` (`requireAuth`) → `{ customer: CustomerLoyaltyDTO | null, config: LoyaltyConfigDTO, isRewardOrder: boolean }`

- [ ] **Step 1: Write failing integration tests in `backend/tests/loyalty.test.ts`**
  - Test Admin `PUT /api/loyalty/config` (`targetOrders: 3`, `prizeName: "Free Latte"`).
  - Test `createOrder` + `collectPayment` for a phone number:
    - Order 1 paid → `loyaltyPoints === 1`, `totalVisits === 1`, `lookup` returns `isRewardOrder: false`.
    - Order 2 paid → `loyaltyPoints === 2`, `totalVisits === 2`, `lookup` returns `isRewardOrder: true` (since next/3rd order completes target 3).
    - Order 3 paid → `loyaltyPoints === 0` (reset!), `rewardsRedeemed === 1`, `totalVisits === 3`.
    - Unpaid/cancelled order does NOT change `loyaltyPoints`.
  - Test `GET /api/customers?search=<phone>` returns `totalCustomers`, `loyaltyPoints`, and `invoiceNumbers` containing `FB-...`.
- [ ] **Step 2: Run test to verify it fails**
  - Run: `node node_modules/vitest/vitest.mjs run backend/tests/loyalty.test.ts`
  - Expected: FAIL (`404` on `/api/loyalty/config`).
- [ ] **Step 3: Implement `loyaltyController.ts` and wire routes in `api.ts`**
  - Normalize phone numbers (`phone.replace(/\s+/g, '').trim()`).
  - Return singleton `LoyaltyConfig` (auto-creating `{ id: 'DEFAULT', targetOrders: 5, prizeName: 'Free Coffee', isEnabled: true }` if missing).
- [ ] **Step 4: Update `orderController.ts`**
  - Normalize `customerPhone` in `createOrder` (do NOT increment `loyaltyPoints` in `createOrder`; keep `totalVisits` or move `totalVisits` + `loyaltyPoints` update cleanly to `collectPayment` when `PAID`, or increment `loyaltyPoints` in `collectPayment` inside `prisma.$transaction`).
  - Inside `collectPayment` `prisma.$transaction`: if `order.customerId` exists and `LoyaltyConfig.isEnabled`:
    - Fetch `config` and `customer`.
    - If `customer.loyaltyPoints + 1 >= config.targetOrders`, update `loyaltyPoints: 0, rewardsRedeemed: { increment: 1 }`; else `loyaltyPoints: { increment: 1 }`.
- [ ] **Step 5: Run tests to verify pass**
  - Run: `node node_modules/vitest/vitest.mjs run backend/tests/loyalty.test.ts`
  - Expected: PASS.

---

### Task 3: Admin Loyalty Management Inside `CouponsTab.tsx`

**Files:**
- Modify: `pos-frontend/src/services/adminApi.ts`
- Modify: `pos-frontend/src/components/admin/CouponsTab.tsx`

**Interfaces:**
- Consumes: `GET /api/loyalty/config`, `PUT /api/loyalty/config`, `GET /api/customers`

- [ ] **Step 1: Add loyalty & customer API methods to `adminApi.ts`**
  - `getLoyaltyConfig()`, `updateLoyaltyConfig(payload)`, `getCustomers(search?: string)`.
- [ ] **Step 2: Add Loyalty Settings & Customer Tracker section to `CouponsTab.tsx`**
  - Compact **Loyalty** card at the top/bottom of `CouponsTab`:
    - Inputs: `Target` (number, e.g. `5`), `Prize` (text, e.g. `Free Coffee`), `Save` button.
  - **Customers** table right below:
    - Shows `Total: N` badge + `Search` input (phone or name).
    - Columns: `Phone`, `Name`, `Loyalty` (`4 / 5` + progress pill), `Orders` (`totalVisits`), `Invoices` (compact chips `FB-1001`, `FB-1002`...).
  - Hyper-minimal UI: 1–2 word buttons, zero clutter.

---

### Task 4: POS Cart Phone Lookup & Congratulations Popup

**Files:**
- Modify: `pos-frontend/src/services/api.ts`
- Modify: `pos-frontend/src/components/pos/OrderReceiptPanel.tsx`
- Modify: `pos-frontend/src/pages/CashierPOS.tsx`

**Interfaces:**
- Consumes: `GET /api/customers/lookup?phone=...` via `api.lookupCustomerByPhone(phone)`

- [ ] **Step 1: Add `lookupCustomerByPhone(phone)` to `api.ts`**
- [ ] **Step 2: Add Phone input + Loyalty badge to `OrderReceiptPanel.tsx`**
  - Add compact `Phone` input alongside `Customer name` in the Cart header.
  - Display subtle loyalty pill when customer is found (e.g. `3/5` or `Reward Ready!`).
- [ ] **Step 3: Wire live lookup + Congratulations popup in `CashierPOS.tsx`**
  - Debounced (`300ms`) lookup when `customerPhone` changes (`>= 7` chars).
  - Auto-fill `customerName` if customer exists and name is blank.
  - If `lookup.isRewardOrder` is `true`, open a clean **Congratulations!** modal showing customer name/phone, `loyaltyPoints + 1 / targetOrders`, and the **Prize** (`prizeName`), with a 1-word `OK` button.
  - Clear `customerPhone`, `customerName`, and `loyaltyStatus` after order is paid/cleared.

---

### Task 5: Final Build, Test Suite & Knowledge Graph Sync

- [ ] **Step 1: Run `npm run build` and `npm --prefix pos-frontend run build`**
  - Expected: Exit code `0`.
- [ ] **Step 2: Run `node node_modules/vitest/vitest.mjs run backend/tests/loyalty.test.ts backend/tests/couponDiscount.test.ts`**
  - Expected: All tests PASS.
- [ ] **Step 3: Run `graphify update .`**
  - Expected: Graph updated cleanly.

