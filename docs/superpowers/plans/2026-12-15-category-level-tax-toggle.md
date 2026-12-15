# Category-Level Tax ON/OFF Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Allow admins to toggle tax (`isTaxable`) ON or OFF per menu `Category` so fixed-price categories (e.g., Soda, Mocktails, Ice Cream, Gelato) are tax-exempt while taxable categories (e.g., Coffee, Frappes) continue charging configured Cash/Card tax rates.

**Architecture:** Add `isTaxable Boolean @default(true)` to `Category` in Prisma/PostgreSQL, expose it via shared Zod schemas and menu APIs, compute proportional taxable net amounts in a single shared backend helper (`taxController.ts`) used by POS orders, public website orders, and receipt previews, and display a subtle `No Tax` badge + `Taxable` subtotal line in POS/Website carts and thermal receipts.

**Tech Stack:** TypeScript 5.5, Prisma ORM 5.20, PostgreSQL (Neon), Express 4.21, Zod 3.23, Vitest, React 18, Next.js 15, Tailwind CSS 3.4.

## Global Constraints

- **No Bloat:** Clean, purposeful production code only; reuse existing tax & menu helpers.
- **English Only:** Standard English throughout all UI, badges, labels, and comments. Zero Urdu or Roman Urdu.
- **3-Color Light Palette:** `#FAF7F2` background, `#111111` primary text, `#71717A` / `#E4E0D7` secondary & borders. No rainbow clutter.
- **Ultra-Minimal Copy:** 1-2 words per badge/label (`No Tax`, `Taxable`, `Tax ON`, `Tax OFF`).
- **Thermal Slip Widths:** Strictly fit 80mm (42 cols) and 58mm (32 cols); prices must never wrap.
- **Production DB Sync Warning:** Because `backend/prisma/schema.prisma` is modified, provide the exact non-destructive `ALTER TABLE` SQL for Neon Production DB.

## Review Focus

- **Mixed Cart with Discount:** Order has Rs. 600 taxable items + Rs. 140 non-taxable items (subtotal Rs. 740) and Rs. 74 (10%) discount -> taxable net must be proportional (`600 - 60 = 540`), NOT `600 - 74` or `740 - 74`.
- **All Non-Taxable Cart:** Order has only `isTaxable = false` items -> `taxAmount` must be `0` and `taxRate` must be `0` even when global tax is enabled.
- **Global Tax Disabled:** When `TaxConfig.isEnabled === false`, `taxAmount` must be `0` regardless of `category.isTaxable`.
- **Order Pay / Edit / Receipt Parity:** Paying a `PUNCHED` waiter/online order (`payOrder`), editing a punched order (`editOrderItems`), and printing an unpaid receipt (`getOrderPrintData`) must all compute the exact same taxable-only `taxAmount`.
- **Backward Compatibility:** Existing categories in Dev & Production DB default to `isTaxable = true` via `DEFAULT true` so live behavior is unchanged until an admin explicitly toggles a category OFF.

---

### Task 1: Database Schema, PostgreSQL Migration SQL & Shared Schemas

**Files:**
- Modify: `backend/prisma/schema.prisma:397-407`
- Create: `backend/prisma/migrations/manual_category_taxable.sql`
- Modify: `shared/src/schemas.ts:106-117`

**Interfaces:**
- Produces:
  - `Category.isTaxable: boolean` (Prisma model + PostgreSQL column `"isTaxable" BOOLEAN NOT NULL DEFAULT true`)
  - `CreateCategorySchema` with optional `isTaxable?: boolean` (default `true`)
  - `UpdateCategorySchema` with optional `isTaxable?: boolean`

- [ ] **Step 1: Add `isTaxable` to `Category` in `backend/prisma/schema.prisma`**
  Add `isTaxable Boolean @default(true)` to `model Category`.
- [ ] **Step 2: Create non-destructive PostgreSQL migration SQL (`backend/prisma/migrations/manual_category_taxable.sql`)**
  ```sql
  ALTER TABLE "Category"
    ADD COLUMN IF NOT EXISTS "isTaxable" BOOLEAN NOT NULL DEFAULT true;
  ```
- [ ] **Step 3: Apply migration to Dev Neon DB and regenerate Prisma client**
  Run: `npx prisma db execute --schema=backend/prisma/schema.prisma --file=backend/prisma/migrations/manual_category_taxable.sql` and `npm run prisma:generate --workspace=backend`.
- [ ] **Step 4: Update `CreateCategorySchema` and `UpdateCategorySchema` in `shared/src/schemas.ts` and build `shared`**
  Add `isTaxable: z.boolean().optional()` to both schemas and run `npm run build --workspace=shared`.

---

### Task 2: Pure Taxable-Net & Tax Calculation Helper + Unit Tests (TDD)

**Files:**
- Modify: `backend/src/controllers/taxController.ts:50-73`
- Modify: `backend/tests/tax.test.ts`

**Interfaces:**
- Consumes: `calculateTaxForPayment(netAmount, paymentMethod, config, amountPaidCard, amountPaidCash)`
- Produces:
  - `computeTaxableNetAmount(items: Array<{ lineTotal: number; isTaxable?: boolean }>, totalDiscount: number): { grossSubtotal: number; taxableSubtotal: number; taxableNetAmount: number; hasNonTaxableItems: boolean }`
  - `calculateTaxForOrder(params: { items: Array<{ lineTotal: number; isTaxable?: boolean }>; discountAmount: number; paymentMethod: 'CASH' | 'CARD' | 'DIGITAL' | 'SPLIT'; config: { isEnabled: boolean; cashRate: number; cardRate: number }; amountPaidCard?: number; amountPaidCash?: number })`

- [ ] **Step 1: Inspect `backend/tests/tax.test.ts` and write failing unit tests for `computeTaxableNetAmount` and `calculateTaxForOrder`**
  Cover: mixed cart, mixed cart with proportional discount, all non-taxable cart, all taxable cart, global tax disabled.
- [ ] **Step 2: Run `npm test --workspace=backend -- tests/tax.test.ts` to verify FAIL**
- [ ] **Step 3: Implement `computeTaxableNetAmount` and `calculateTaxForOrder` in `backend/src/controllers/taxController.ts`**
- [ ] **Step 4: Run `npm test --workspace=backend -- tests/tax.test.ts` to verify PASS**

---

### Task 3: Backend Controllers & Thermal Receipt Support

**Files:**
- Modify: `backend/src/controllers/menuController.ts` (`getMenu`, `getAdminMenu`, `createCategory`, `updateCategory` — include & persist `isTaxable`)
- Modify: `backend/src/controllers/orderController.ts` (`createOrder`, `payOrder`, `editOrderItems`, `getOrderPrintData` — compute `taxCalc` using `calculateTaxForOrder` with item `category.isTaxable`, and pass `taxableSubtotal` to print data)
- Modify: `backend/src/controllers/publicOrderController.ts` (online website order tax calculation using `calculateTaxForOrder`)
- Modify: `shared/src/schemas.ts` (`PrintOrderData` interface: optional `taxableSubtotal?: number`)
- Modify: `backend/src/services/EscPosGenerator.ts` (show `Taxable` line in receipt totals when `taxableSubtotal !== undefined && taxableSubtotal < subtotal - discountAmount`)

- [ ] **Step 1: Update `menuController.ts` to return and update `isTaxable` on `Category`**
- [ ] **Step 2: Update `orderController.ts` and `publicOrderController.ts` to use `calculateTaxForOrder`**
- [ ] **Step 3: Update `PrintOrderData` and `EscPosGenerator.ts` for mixed-tax receipt totals**
- [ ] **Step 4: Run backend build & tax/order tests (`npm run build --workspace=backend` and relevant Vitest suites)**

---

### Task 4: Admin Panel Category Tax ON/OFF Toggle

**Files:**
- Modify: `pos-frontend/src/services/adminApi.ts` (`Category` type + `createCategory` / `updateCategory` payloads include `isTaxable`)
- Modify: `pos-frontend/src/components/admin/MenuTab.tsx` (add compact `Tax ON` / `Tax OFF` toggle pill button on each category card/header)
- Modify: `pos-frontend/src/components/admin/AddCategoryModal.tsx` (optional `Taxable` checkbox defaulting to `true`)

- [ ] **Step 1: Update `adminApi.ts` types and methods**
- [ ] **Step 2: Add `Tax ON` / `Tax OFF` toggle on each category in `MenuTab.tsx` and checkbox in `AddCategoryModal.tsx`**
- [ ] **Step 3: Verify `pos-frontend` TypeScript compilation**

---

### Task 5: POS Cart, Payment Modal, Customer Display & Public Website Cart

**Files:**
- Modify: `pos-frontend/src/types/index.ts` (or local `Category` / `CartItem` types in `pos-frontend/src/`)
- Modify: `pos-frontend/src/pages/CashierPOS.tsx` (propagate `isTaxable` on categories/cart items, show `No Tax` badge on non-taxable cart items, compute `taxableNet` and pass to `CartPanel` & `TenderModal`)
- Modify: `pos-frontend/src/components/pos/CartPanel.tsx` (if separate component — render `No Tax` badge & `Taxable` subtotal line)
- Modify: `pos-frontend/src/components/TenderModal.tsx` (accept `taxableNetAmount` / `hasNonTaxableItems` so Cash/Card/Split tax matches backend 100%)
- Modify: `pos-frontend/src/pages/WaiterTablet.tsx` (show `No Tax` badge and taxable-only tax estimate)
- Modify: `pos-frontend/src/pages/CustomerDisplay.tsx` (show `No Tax` badge / `Taxable` line)
- Modify: `website/src/types/` & `website/src/context/CartContext.tsx` & `website/src/app/checkout/page.tsx` (respect `category.isTaxable` and show `No Tax` badge)

- [ ] **Step 1: Inspect `CartPanel.tsx`, `CashierPOS.tsx`, `TenderModal.tsx`, `WaiterTablet.tsx`, `CustomerDisplay.tsx`, and `website` cart/checkout**
- [ ] **Step 2: Update POS cart & modals to display `No Tax` badge and compute taxable-only tax**
- [ ] **Step 3: Update Website cart & checkout to display `No Tax` badge and compute taxable-only tax**
- [ ] **Step 4: Run full builds (`shared`, `backend`, `pos-frontend`, `website`) and backend tests, then `graphify update .`**

