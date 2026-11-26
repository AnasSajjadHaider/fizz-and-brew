# Vendor Purchasing, Multi-Unit Stocking & Unified AP Ledger Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a production-grade, double-entry Vendor Purchasing, Payment Settlement, Purchase Return, and Date-Wise Accounts Payable / Receivable Ledger system unified with Fizz & Brew's Inventory and Shift Cash Drawer accounting.

**Architecture:** Atomic PostgreSQL transactions (`prisma.$transaction` with row-level `FOR UPDATE` locks on `Supplier`) sit behind pure domain services (`UnitConversionService`, `VendorNarrationService`, `PurchaseAccountingService`) and Express controllers. All ledger entries (`VendorLedgerEntry`) are append-only with deterministic 1-line auto-narration, O(1) running balance calculation (plus window-function recalculation for backdated entries), keyset cursor pagination, and a unified Accounts Dashboard summarizing Payable ("To Pay") and Receivable/Advance ("To Receive") across all vendors in one SQL pass.

**Tech Stack:** TypeScript, Node.js, Express, Neon PostgreSQL, Prisma ORM, Zod (`@fizz-and-brew/shared`), Vitest, Supertest, React, Tailwind CSS.

**Skills Governed:** `/cafe-accountant`, `/sql-query-optimizer`, `/frontend-design`, `/writing-plans`, `/executing-plans`.

---

## Global Constraints

- **Atomicity & Concurrency:** Every financial + inventory mutation (`PurchaseInvoice`, `VendorPayment`, `PurchaseReturn`, `Void`) runs inside a single `prisma.$transaction({ maxWait: 10000, timeout: 15000 })` with `SELECT id FROM "Supplier" WHERE id = $1 FOR UPDATE` serialization and atomic `{ increment }` / `{ decrement }`.
- **Idempotency:** `PurchaseInvoice`, `VendorPayment`, and `PurchaseReturn` enforce unique `idempotencyKey` guards to prevent duplicate submissions on peak-rush double-clicks or flaky Wi-Fi.
- **Immutable Ledger:** Posted `VendorLedgerEntry` rows are never updated or deleted (except recalculating `balanceAfter` when inserting a backdated entry). Mistakes are corrected via `VOID` / `RETURN` / `ADJUSTMENT` entries.
- **Cash Drawer Boundary (`/cafe-accountant`):** Only `CASH_DRAWER` payments/refunds touch `Shift` (`CashMovement` `CASH_OUT` / `CASH_IN`). `BANK_TRANSFER`, `DIGITAL_WALLET`, and `OWNER_CASH` never alter register expected cash.
- **Query Performance (`/sql-query-optimizer`):** Zero `SELECT *`, zero N+1 loops, composite equality-range-sort indexes, keyset cursor pagination on ledger queries, and single aggregated SQL query for the all-accounts summary.
- **UI Aesthetic (`/frontend-design`):** "Espresso Khata" utilitarian editorial ledger within Fizz & Brew's palette (`#EAE1D5`, `#2B150C`, `#4A2A1A`, `#8C5835`, `#D5C8B7`, `#FFFFFF`), tabular monospace numbers (`font-mono tabular-nums`), 1-line auto-narration, zero layout shift, full keyboard accessibility.
- **UI Copy:** Clean, concise English labels across all screens, buttons, receipts, and error messages.

## Review Focus

1. **Backdated Entry Running Balance Drift:** Inserting a `PurchaseInvoice` or `VendorPayment` with yesterday's `entryDate` must trigger a vendor-scoped window recalculation of `balanceAfter` for entries from that timestamp forward so chronological running balances never invert or drift.
2. **Pack/Bulk Unit Rounding & Total Mismatch:** Buying `3 Cartons` (`1 Carton = 12 L = 12,000 ml`) for a total of `Rs. 9,500` yields an irrational per-ml cost (`0.263888...`); `PurchaseAccountingService` must preserve exact `lineTotal` (`9500.00`) for AP credit while computing 4-decimal `costPerBaseUnit` (`0.2639`) for WAC without causing `sum(lineTotals) != invoice.totalAmount`.
3. **Insufficient Cash Drawer Guard:** Attempting a `CASH_DRAWER` vendor payment exceeding `ExpectedCash` (or when no shift is `OPEN`) must roll back cleanly with `400`/`403` and zero partial `VendorPayment` or `VendorLedgerEntry` persistence.
4. **Overpayment / Return Creating Advance Receivable (`balance < 0`):** Paying `Rs. 15,000` against a `Rs. 10,000` bill (or returning `Rs. 3,000` of goods on an already-paid bill) must flip `Supplier.currentBalance` to `-5000` / `-3000` (Receivable / Advance) and show accurately in the "Receivable (To Receive)" summary card.
5. **Legacy `StockLog` Cutover Integrity:** Historical `StockLog(RESTOCK)` rows created before the AP Ledger upgrade have no payment data; they must NOT be blindly turned into unpaid AP debt (which would fabricate fake payables). Instead, vendors support an explicit `Opening Balance` (`PAYABLE` or `ADVANCE`) entry, and legacy `StockLog` rows remain accessible in a read-only "Pre-Ledger Restocks" section.

---

## File Structure Overview

- `shared/src/enums.ts` — Add `VendorPaymentMethod`, `PurchaseStatus`, `VendorLedgerType`, `SupplierBalanceType`.
- `shared/src/schemas.ts` — Add Zod schemas for `UpdateSupplierSchema`, `CreatePurchaseInvoiceSchema`, `VoidPurchaseInvoiceSchema`, `CreateVendorPaymentSchema`, `CreatePurchaseReturnSchema`, `VendorOpeningBalanceSchema`.
- `backend/prisma/schema.prisma` — Extend `Supplier`, `Ingredient`, `Unit`, `StockLog`, `Shift`, `User`; add `PurchaseInvoice`, `PurchaseInvoiceItem`, `VendorPayment`, `VendorReturn`, `VendorReturnItem`, `VendorLedgerEntry` with optimized composite indexes.
- `backend/src/services/UnitConversionService.ts` — Extend with `resolvePurchaseUnits()` (base unit, derived unit, custom pack size, rate-per-pack vs line-total mode).
- `backend/src/services/VendorNarrationService.ts` — Pure 1-line deterministic narration formatter for every ledger event.
- `backend/src/services/PurchaseAccountingService.ts` — Pure domain calculator for invoice totals, proportional discount/freight cost allocation, WAC cost update, FIFO bill settlement allocation, and ledger math.
- `backend/src/controllers/vendorController.ts` — Optimized endpoints for Vendor Accounts Overview, Vendor CRUD + Opening Balance, Keyset Ledger + CSV Export, Purchase Invoices (Create/List/Detail/Void), Vendor Payments, and Purchase Returns.
- `backend/src/controllers/adminController.ts` — Unify `adjustInventory` (`RESTOCK_PURCHASE` with `supplierId`) to optionally/cleanly integrate or delegate when vendor billing is used, and clean up `getSuppliers`.
- `backend/src/routes/api.ts` — Register `/admin/vendors/*` and `/admin/purchases/*` routes under `SUPER_ADMIN` RBAC.
- `pos-frontend/src/services/adminApi.ts` — Typed API methods and DTOs for unified vendors, purchases, payments, returns, and ledger.
- `pos-frontend/src/components/admin/VendorsTab.tsx` — Unified **Accounts & Vendors** workspace (Payable / Receivable / Net summary cards, balance filters, vendor table, quick actions).
- `pos-frontend/src/components/admin/VendorFormModal.tsx` — Unified Add / Edit Vendor + Opening Balance (`Payable` / `Advance`) modal (replaces `SuppliersModal.tsx` duplication).
- `pos-frontend/src/components/admin/PurchaseInvoiceModal.tsx` — Multi-item Purchase Bill modal with unit/pack converter, total/rate mode, optional immediate payment (`Cash Drawer` / `Bank` / `Digital` / `Owner`), and live 1-line narration preview.
- `pos-frontend/src/components/admin/VendorAccountDrawer.tsx` — Date-wise Khata Ledger (cursor pagination, date filters, CSV export, print), Bills list (with Pay / Return / Void actions), and Linked Items.
- `pos-frontend/src/components/admin/VendorPaymentModal.tsx` — Pay Vendor / Record Advance / FIFO auto-allocation or specific bill payment with live drawer balance check.
- `pos-frontend/src/components/admin/VendorReturnModal.tsx` — Purchase Return / Debit Note modal against a bill or vendor stock.
- `pos-frontend/src/components/admin/InventoryTab.tsx` & `StockAdjustmentModal.tsx` — Replace `SuppliersModal` popup with direct vendor workflow link & unified restock experience.

---

### Ticket 1: Database Schema, Optimized Composite Indexes & Shared Contracts

**Files:**
- Modify: `shared/src/enums.ts`
- Modify: `shared/src/schemas.ts`
- Modify: `backend/prisma/schema.prisma`
- Test: `shared/tests/vendorSchemas.test.ts`

**Interfaces:**
- Produces Enums: `VendorPaymentMethod` (`CASH_DRAWER | BANK_TRANSFER | DIGITAL_WALLET | OWNER_CASH`), `PurchaseStatus` (`UNPAID | PARTIAL | PAID | VOIDED`), `VendorLedgerType` (`OPENING | PURCHASE | PAYMENT | RETURN | VOID | ADJUSTMENT`), `SupplierBalanceType` (`PAYABLE | ADVANCE`).
- Produces Schemas: `UpdateSupplierSchema`, `VendorOpeningBalanceSchema`, `CreatePurchaseInvoiceSchema`, `VoidPurchaseInvoiceSchema`, `CreateVendorPaymentSchema`, `CreatePurchaseReturnSchema`.
- Produces Prisma Models: `PurchaseInvoice`, `PurchaseInvoiceItem`, `VendorPayment`, `VendorReturn`, `VendorReturnItem`, `VendorLedgerEntry`; extends `Supplier` with `currentBalance Decimal @default(0.0) @db.Decimal(12, 2)`, `totalPurchased`, `totalPaid`, `lastTransactionAt`, and `Ingredient` with `defaultPackSize Decimal?`, `defaultPackName String?`.

- [ ] **Step 1: Write failing Zod schema tests in `shared/tests/vendorSchemas.test.ts`**
Assert:
- `CreatePurchaseInvoiceSchema` accepts valid multi-item purchase with `quantity > 0`, `packMultiplier >= 1`, `discountAmount >= 0`, `otherCharges >= 0`, optional `paidAmount >= 0` + `paymentMethod`, and rejects empty items or negative prices.
- `CreateVendorPaymentSchema` enforces `amount > 0`, valid `VendorPaymentMethod`, optional `purchaseInvoiceId`, and `idempotencyKey`.
- `CreatePurchaseReturnSchema` enforces `items.length >= 1`, mandatory `reason`, and `refundToCashDrawer` boolean.
- `VendorOpeningBalanceSchema` accepts `balanceType: 'PAYABLE' | 'ADVANCE'`, `amount > 0`, and `entryDate`.

- [ ] **Step 2: Run test to verify it fails**
Run: `npx vitest run shared/tests/vendorSchemas.test.ts`
Expected: FAIL (`CreatePurchaseInvoiceSchema` not exported).

- [ ] **Step 3: Add enums to `shared/src/enums.ts` and schemas to `shared/src/schemas.ts`**
Implement exact enums and Zod schemas with strict finite positive/nonnegative bounds and trimmed strings.

- [ ] **Step 4: Run schema tests & shared build**
Run: `npx vitest run shared/tests/vendorSchemas.test.ts && npm --workspace shared run build`
Expected: PASS and clean build.

- [ ] **Step 5: Update `backend/prisma/schema.prisma` with optimized models and SQL indexes**
Add models & indexes:
- On `Supplier`: `currentBalance Decimal @default(0.0) @db.Decimal(12, 2)`, `totalPurchased Decimal @default(0.0) @db.Decimal(12, 2)`, `totalPaid Decimal @default(0.0) @db.Decimal(12, 2)`, `lastTransactionAt DateTime?`, `@@index([isActive, currentBalance])`, `@@index([isActive, name])`.
- On `PurchaseInvoice`: `invoiceNumber String @unique`, `vendorBillNo String?`, `supplierId String`, `invoiceDate DateTime`, `subtotal Decimal(12,2)`, `discountAmount Decimal(12,2) @default(0)`, `otherCharges Decimal(12,2) @default(0)`, `totalAmount Decimal(12,2)`, `paidAmount Decimal(12,2) @default(0)`, `status PurchaseStatus @default(UNPAID)`, `notes String?`, `idempotencyKey String? @unique`, `voidReason String?`, `voidedAt DateTime?`, `voidedByUserId String?`, `createdByUserId String`, `@@index([supplierId, status, invoiceDate(sort: Desc)])`, `@@index([invoiceDate(sort: Desc)])`.
- On `VendorPayment`: `paymentNumber String @unique`, `supplierId String`, `purchaseInvoiceId String?`, `shiftId String?`, `cashMovementId String?`, `paymentDate DateTime`, `amount Decimal(12,2)`, `paymentMethod VendorPaymentMethod`, `referenceNo String?`, `notes String?`, `idempotencyKey String? @unique`, `createdByUserId String`, `@@index([supplierId, paymentDate(sort: Desc)])`.
- On `VendorReturn`: `returnNumber String @unique`, `supplierId String`, `purchaseInvoiceId String?`, `shiftId String?`, `cashMovementId String?`, `returnDate DateTime`, `totalAmount Decimal(12,2)`, `refundToCashDrawer Boolean @default(false)`, `reason String`, `idempotencyKey String? @unique`, `createdByUserId String`, `@@index([supplierId, returnDate(sort: Desc)])`.
- On `VendorLedgerEntry`: `supplierId String`, `entryDate DateTime`, `type VendorLedgerType`, `refNumber String`, `narration String`, `debit Decimal(12,2) @default(0)`, `credit Decimal(12,2) @default(0)`, `balanceAfter Decimal(12,2)`, `paymentMethod VendorPaymentMethod?`, `purchaseInvoiceId String?`, `vendorPaymentId String?`, `vendorReturnId String?`, `createdByUserId String`, `createdAt DateTime @default(now())`, `@@index([supplierId, entryDate(sort: Desc), createdAt(sort: Desc), id(sort: Desc)])`.

- [ ] **Step 6: Push schema & generate Prisma client**
Run: `npm --workspace backend run prisma:generate && npx prisma db push --schema=backend/prisma/schema.prisma`
Expected: Schema synced to Neon PostgreSQL and `@prisma/client` regenerated.

- [ ] **Step 7: Commit Ticket 1**
```bash
git add shared/ backend/prisma/schema.prisma
git commit -m "feat(schema): add vendor purchasing, payments, returns, and AP ledger models with composite indexes"
```

---

### Ticket 2: Pure Domain Services — Unit Conversion, 1-Line Auto-Narration & Purchase Accounting (TDD)

**Files:**
- Modify: `backend/src/services/UnitConversionService.ts`
- Create: `backend/src/services/VendorNarrationService.ts`
- Create: `backend/src/services/PurchaseAccountingService.ts`
- Test: `backend/tests/vendorDomain.test.ts`

**Interfaces:**
- `UnitConversionService.resolvePurchaseLine(input: { quantity: number; unitLabel: string; unitMultiplier: number; pricingMode: 'PER_UNIT' | 'LINE_TOTAL'; priceInput: number; baseUnitSymbol: string }) -> { baseQty: number; lineTotal: number; costPerBaseUnit: number; displayQtyUnit: string }`
- `VendorNarrationService.formatPurchase(params) -> string` (always clean 1-line summary, e.g., `Bill #PUR-1001 · Whole Milk 24 L, Beans 5 kg · Unpaid`)
- `VendorNarrationService.formatPayment(params) -> string` (e.g., `Paid via Bank (TID-991) · Settled #PUR-1001`)
- `VendorNarrationService.formatReturn(params) -> string` (e.g., `Return #RET-1001 · Whole Milk 6 L (Sour batch)`)
- `VendorNarrationService.formatVoid(params) -> string` (e.g., `Void #PUR-1001 · Duplicate entry`)
- `PurchaseAccountingService.calculateInvoiceTotals(lines, discountAmount, otherCharges)` -> returns `subtotal`, `totalAmount`, and proportional `effectiveCostPerBaseUnit` per line so inventory asset value equals net invoice payable.
- `PurchaseAccountingService.allocatePaymentFifo(openInvoices, paymentAmount)` -> returns per-invoice `appliedAmount`, `nextPaidAmount`, `nextStatus` (`PARTIAL | PAID`), and `unallocatedAdvance`.

- [ ] **Step 1: Write comprehensive failing unit tests in `backend/tests/vendorDomain.test.ts`**
Cover:
1. Buying `2` Cartons (`12000` ml each) via `LINE_TOTAL = 6500` -> `baseQty = 24000`, `lineTotal = 6500`, `costPerBaseUnit = 0.2708`, `displayQtyUnit = "2 Carton (24 L)"`.
2. Buying `5` kg (`1000` g each) via `PER_UNIT = 3800` -> `baseQty = 5000`, `lineTotal = 19000`, `costPerBaseUnit = 3.8`.
3. Invoice discount (`Rs. 500`) + delivery charges (`Rs. 300`) proportionally adjusts each item's `effectiveCostPerBaseUnit` and sums cleanly to `totalAmount`.
4. WAC calculation with positive stock vs negative stock (`existingStock = -500` clamps numerator to `0`).
5. FIFO payment allocation across 2 unpaid bills (`Rs. 4000` + `Rs. 3000`) when paying `Rs. 8500` -> settles both (`PAID`) and leaves `1500` unallocated advance (`balance < 0`).
6. Single-line narration truncation when invoice has 5+ items (caps at 2 items + `+3 more`, zero newlines, max 160 chars).

- [ ] **Step 2: Run tests to verify they fail**
Run: `npx vitest run backend/tests/vendorDomain.test.ts`
Expected: FAIL (`VendorNarrationService` and `PurchaseAccountingService` do not exist).

- [ ] **Step 3: Implement `UnitConversionService`, `VendorNarrationService`, and `PurchaseAccountingService`**
Implement exact pure functions with 4-decimal stock/cost precision and 2-decimal currency precision.

- [ ] **Step 4: Run domain unit tests**
Run: `npx vitest run backend/tests/vendorDomain.test.ts`
Expected: PASS (all cases green).

- [ ] **Step 5: Commit Ticket 2**
```bash
git add backend/src/services/UnitConversionService.ts backend/src/services/VendorNarrationService.ts backend/src/services/PurchaseAccountingService.ts backend/tests/vendorDomain.test.ts
git commit -m "feat(domain): add purchase unit resolution, auto 1-line narration, and AP accounting services"
```

---

### Ticket 3: Atomic Purchase Bill Engine (`POST / GET / Void`)

**Files:**
- Create: `backend/src/controllers/vendorController.ts` (Purchase Bill handlers + shared `appendVendorLedgerEntry` transaction helper)
- Modify: `backend/src/routes/api.ts`
- Test: `backend/tests/vendorPurchase.test.ts`

**Interfaces:**
- `appendVendorLedgerEntry(tx, params)` — Locks `Supplier` row via `SELECT id FROM "Supplier" WHERE id = $1 FOR UPDATE`. If `entryDate >= latestEntryDate`, computes `balanceAfter = currentBalance + credit - debit` in `O(1)`. If backdated (`entryDate < latestEntryDate`), inserts row and runs single SQL CTE/window recalculation for that vendor's entries `>= entryDate`, then updates `Supplier.currentBalance` atomically.
- `POST /api/admin/purchases` -> `createPurchaseInvoice` (`SUPER_ADMIN`)
- `GET /api/admin/purchases` -> `getPurchaseInvoices` (`SUPER_ADMIN`, filtered by `supplierId`, `status`, cursor-paginated)
- `GET /api/admin/purchases/:id` -> `getPurchaseInvoiceDetail` (`SUPER_ADMIN`)
- `POST /api/admin/purchases/:id/void` -> `voidPurchaseInvoice` (`SUPER_ADMIN`, requires admin password + `reason`)

- [ ] **Step 1: Write failing integration tests in `backend/tests/vendorPurchase.test.ts`**
Test:
1. Creating a multi-item credit Purchase Invoice (`2 kg` beans + `10 L` milk): increments both ingredients' `currentStock`, updates WAC `costPerBaseUnit`, creates `StockLog(RESTOCK)`, posts `VendorLedgerEntry(CREDIT)`, sets `Supplier.currentBalance == totalAmount`, and generates 1-line narration.
2. Creating a Purchase Invoice with immediate `CASH_DRAWER` payment: verifies `Shift` is open & `ExpectedCash >= paidAmount`, creates `VendorPayment` + `CashMovement(CASH_OUT)` + `VendorLedgerEntry(CREDIT)` + `VendorLedgerEntry(DEBIT)`, sets invoice `status = 'PAID'` or `'PARTIAL'`.
3. Idempotency guard: re-sending same `idempotencyKey` returns existing invoice without double-incrementing stock or vendor balance.
4. Voiding a posted Purchase Invoice with invalid admin password returns `403`; with valid password reverses ingredient stock, posts `VendorLedgerEntry(VOID)` debit, marks invoice `VOIDED`, and keeps ledger append-only.

- [ ] **Step 2: Run tests to verify they fail**
Run: `npx vitest run backend/tests/vendorPurchase.test.ts`
Expected: FAIL (routes/controller missing).

- [ ] **Step 3: Implement `vendorController.ts` purchase handlers & `appendVendorLedgerEntry`, wire routes in `api.ts`**
Ensure all DB queries use explicit `select` and batch `findMany({ where: { id: { in: ingredientIds } } })` — zero N+1 loops inside transactions.

- [ ] **Step 4: Run tests to verify they pass**
Run: `npx vitest run backend/tests/vendorPurchase.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit Ticket 3**
```bash
git add backend/src/controllers/vendorController.ts backend/src/routes/api.ts backend/tests/vendorPurchase.test.ts
git commit -m "feat(api): implement atomic purchase bills, unit conversion restock, and admin-locked void"
```

---

### Ticket 4: Vendor Payments (`Pay Vendor`) & Purchase Returns (`Debit Note`)

**Files:**
- Modify: `backend/src/controllers/vendorController.ts`
- Modify: `backend/src/routes/api.ts`
- Test: `backend/tests/vendorPaymentsReturns.test.ts`

**Interfaces:**
- `POST /api/admin/vendors/:id/payments` -> `recordVendorPayment` (`SUPER_ADMIN`)
  - Supports specific `purchaseInvoiceId` OR automatic FIFO allocation across unpaid/partial invoices (`orderBy: [{ invoiceDate: 'asc' }, { createdAt: 'asc' }]`).
  - Supports `CASH_DRAWER` (requires `OPEN` shift & `expectedCash >= amount`, creates `CashMovement(CASH_OUT)`), `BANK_TRANSFER`, `DIGITAL_WALLET`, `OWNER_CASH`.
  - Overpayments cleanly flip `Supplier.currentBalance < 0` (Advance Receivable).
- `POST /api/admin/vendors/:id/returns` -> `createPurchaseReturn` (`SUPER_ADMIN`)
  - Decrements ingredient `currentStock` + logs `StockLog(ADJUSTMENT)` + posts `VendorLedgerEntry(RETURN)` debit.
  - If `refundToCashDrawer: true`, requires `OPEN` shift and creates `CashMovement(CASH_IN)` + offsets balance cleanly.

- [ ] **Step 1: Write failing integration tests in `backend/tests/vendorPaymentsReturns.test.ts`**
Test:
1. FIFO lump-sum payment via `BANK_TRANSFER` settles oldest invoice first, partially settles second invoice, leaves `CashMovement` untouched, and posts 1-line narration.
2. `CASH_DRAWER` payment exceeding `ExpectedCash` fails with `400` and rolls back completely.
3. `CASH_DRAWER` payment within `ExpectedCash` creates `CashMovement(CASH_OUT)` and reduces `Shift` expected cash accurately.
4. Overpayment flips `Supplier.currentBalance` negative (Advance Receivable).
5. Purchase Return reduces ingredient stock, credits/reduces vendor payable (`Debit` entry), and handles cash-drawer refund when requested.
6. Backdated payment (`paymentDate` earlier than latest ledger entry) recalculates subsequent `balanceAfter` values deterministically.

- [ ] **Step 2: Run tests to verify they fail**
Run: `npx vitest run backend/tests/vendorPaymentsReturns.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement `recordVendorPayment` and `createPurchaseReturn` in `vendorController.ts` and wire routes**

- [ ] **Step 4: Run tests to verify they pass**
Run: `npx vitest run backend/tests/vendorPaymentsReturns.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit Ticket 4**
```bash
git add backend/src/controllers/vendorController.ts backend/src/routes/api.ts backend/tests/vendorPaymentsReturns.test.ts
git commit -m "feat(api): add vendor payments (FIFO/drawer/bank), purchase returns, and backdated ledger recalculation"
```

---

### Ticket 5: Unified Vendor Accounts Summary, CRUD, Opening Balance & Keyset-Paginated Date-Wise Ledger

**Files:**
- Modify: `backend/src/controllers/vendorController.ts`
- Modify: `backend/src/routes/api.ts`
- Modify: `backend/src/controllers/adminController.ts` (update `getSuppliers` or deprecate/unify cleanly)
- Test: `backend/tests/vendorLedgerQuery.test.ts`

**Interfaces:**
- `GET /api/admin/vendors/accounts` -> Single optimized query returning:
  - `summary`: `{ totalPayable, payableVendorsCount, totalReceivable, receivableVendorsCount, netPosition, totalPurchased30d, totalPaid30d }` (computed via Prisma `aggregate` / SQL `SUM` with zero full-table JS scans)
  - `vendors`: list with `id, name, phone, email, address, isActive, currentBalance, totalPurchased, totalPaid, unpaidBillsCount, linkedItemsCount, lastTransactionAt`
- `PUT /api/admin/suppliers/:id` -> `updateSupplier` (`SUPER_ADMIN`; blocks `isActive: false` if `currentBalance != 0`)
- `POST /api/admin/vendors/:id/opening-balance` -> `setVendorOpeningBalance` (`SUPER_ADMIN`; atomic `PAYABLE` credit or `ADVANCE` debit entry)
- `GET /api/admin/vendors/:id/ledger` -> `getVendorLedger` (`SUPER_ADMIN`)
  - Query params: `from`, `to`, `type`, `cursor` (`entryDate|createdAt|id`), `limit` (max 50), `format=csv`
  - Uses keyset cursor pagination on `(entryDate DESC, createdAt DESC, id DESC)` + returns period `openingBalance`, `periodDebit`, `periodCredit`, `closingBalance`, `entries`, `nextCursor`.

- [ ] **Step 1: Write failing integration tests in `backend/tests/vendorLedgerQuery.test.ts`**
Test:
1. `GET /api/admin/vendors/accounts` returns accurate `totalPayable` (sum of `balance > 0`), `totalReceivable` (abs sum of `balance < 0`), `netPosition`, and `unpaidBillsCount`.
2. `GET /api/admin/vendors/:id/ledger` with date range (`from`/`to`) computes exact `openingBalance` (sum before `from`), `periodDebit`, `periodCredit`, `closingBalance`, and pages smoothly via `nextCursor` with zero duplicates or skipped rows.
3. `GET /api/admin/vendors/:id/ledger?format=csv` returns valid CSV headers & escaped 1-line narrations.
4. `PUT /api/admin/suppliers/:id` blocks deactivating a vendor with non-zero `currentBalance` (`400`).

- [ ] **Step 2: Run tests to verify they fail**
Run: `npx vitest run backend/tests/vendorLedgerQuery.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement optimized queries in `vendorController.ts`, clean up `adminController.ts`, and wire routes in `api.ts`**

- [ ] **Step 4: Run tests to verify they pass**
Run: `npx vitest run backend/tests/vendorLedgerQuery.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit Ticket 5**
```bash
git add backend/src/controllers/vendorController.ts backend/src/controllers/adminController.ts backend/src/routes/api.ts backend/tests/vendorLedgerQuery.test.ts
git commit -m "feat(api): add unified vendor accounts summary, keyset-paginated ledger, CSV export, and opening balance"
```

---

### Ticket 6: Unify Legacy `StockAdjustmentModal` & `InventoryTab` with AP Ledger

**Files:**
- Modify: `backend/src/controllers/adminController.ts` (`adjustInventory`)
- Modify: `shared/src/schemas.ts` (`AdjustInventorySchema` optional `recordPurchaseBill?: boolean`, `paymentMethod?: VendorPaymentMethod`, `paidAmount?: number`)
- Modify: `pos-frontend/src/components/admin/StockAdjustmentModal.tsx`
- Modify: `pos-frontend/src/components/admin/InventoryTab.tsx`
- Test: `backend/tests/inventoryVendorSync.test.ts`

**Interfaces:**
- When `StockAdjustmentModal` performs `+ Restock` with a `supplierId` selected, it defaults to recording a 1-item `PurchaseInvoice` + `VendorLedgerEntry` (with optional "Paid Now" selector) so **stock restocks and vendor accounts never diverge**; wastage (`WASTAGE_SPOILAGE`) and `MANUAL_AUDIT` remain pure inventory actions.
- In `InventoryTab`, replace the redundant `SuppliersModal` popup with direct navigation to the unified `Vendors` tab (passing callback from `AdminDashboard.tsx`).

- [ ] **Step 1: Write failing integration test in `backend/tests/inventoryVendorSync.test.ts`**
Test: Restocking an ingredient via unified purchase/adjust payload with `supplierId` and `recordPurchaseBill: true` increments `Ingredient.currentStock` AND posts `PurchaseInvoice` + `VendorLedgerEntry` atomically.

- [ ] **Step 2: Run test to verify it fails**
Run: `npx vitest run backend/tests/inventoryVendorSync.test.ts`
Expected: FAIL.

- [ ] **Step 3: Update `AdjustInventorySchema`, `adjustInventory`, `InventoryTab.tsx`, and `StockAdjustmentModal.tsx`**

- [ ] **Step 4: Run test to verify it passes**
Run: `npx vitest run backend/tests/inventoryVendorSync.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit Ticket 6**
```bash
git add shared/src/schemas.ts backend/src/controllers/adminController.ts pos-frontend/src/components/admin/InventoryTab.tsx pos-frontend/src/components/admin/StockAdjustmentModal.tsx backend/tests/inventoryVendorSync.test.ts
git commit -m "feat(inventory): unify inventory restock and vendor shortcut with AP ledger"
```

---

### Ticket 7: Frontend UI — Unified Accounts & Vendors Hub + Multi-Unit Purchase Bill Modal (`/frontend-design`)

**Design Direction Summary:**
- **Aesthetic Name:** *Espresso Khata* — Utilitarian editorial accounting ledger tailored to Fizz & Brew's warm parchment & roast-espresso design tokens (`--cafe-bg: #EAE1D5`, `--cafe-dark: #2B150C`, `--cafe-mocha: #4A2A1A`, `--cafe-caramel: #8C5835`, `--cafe-border: #D5C8B7`, `--cafe-surface: #FFFFFF`).
- **Differentiation Anchor:** Every financial state is legible in under 2 seconds via right-aligned `font-mono tabular-nums` figures, explicit **Payable (To Pay)** vs **Advance (Receivable)** directional badges, and auto-generated single-line accounting narrations.
- **DFII Assessment:** Impact 4 + Fit 5 + Feasibility 5 + Performance 5 − Consistency Risk 1 = **18/19 (Excellent)**.

**Files:**
- Modify: `pos-frontend/src/services/adminApi.ts`
- Modify: `pos-frontend/src/pages/AdminDashboard.tsx` (add `Vendor Payments` sidebar tab alongside `Vendors`, connect `InventoryTab` -> `Vendors` navigation)
- Create: `pos-frontend/src/components/admin/VendorFormModal.tsx` (Add/Edit Vendor + Opening Balance)
- Create: `pos-frontend/src/components/admin/PurchaseInvoiceModal.tsx` (Multi-item Purchase Bill with Unit/Pack selector, Rate-per-unit vs Line-total toggle, live 1-line narration preview, optional immediate payment)
- Rewrite: `pos-frontend/src/components/admin/VendorsTab.tsx` (Unified Accounts Dashboard: 3 KPI summary cards — Payable / Receivable / Net Position, filter pills, vendor accounts table with direct `Buy Stock`, `Pay`, and `Ledger` actions)
- Create: `pos-frontend/src/components/admin/VendorPaymentsTab.tsx` (Dedicated `Vendor Payments` tab: cross-vendor date-wise Purchase Bills & Vendor Payments tables, filters by vendor/status/payment mode, `+ New Purchase Bill` and `+ Pay Vendor` actions)
- Delete/Retire: `pos-frontend/src/components/admin/SuppliersModal.tsx` (replaced cleanly by `VendorFormModal.tsx`)

- [ ] **Step 1: Add typed API contracts and methods to `pos-frontend/src/services/adminApi.ts`**
Include interfaces for `VendorAccountSummary`, `VendorAccountItem`, `VendorLedgerEntryItem`, `PurchaseInvoiceItemDTO`, and all fetch/mutate helpers.

- [ ] **Step 2: Create `VendorFormModal.tsx` (Add / Edit / Opening Balance / Deactivate)**

- [ ] **Step 3: Create `PurchaseInvoiceModal.tsx` (Multi-Item Purchase + Unit/Pack Calculator + Instant Narration Preview)**
Include:
- Unit & Pack converter (`Base unit`, `Derived kg/L`, or `Pack/Carton × Multiplier`)
- Toggle between `Rate / Unit` and `Total Amount` (auto-computes per-base-unit cost)
- Discount / Delivery charges
- Optional `Pay Now` section (`Unpaid Credit` | `Cash Drawer` | `Bank` | `Digital` | `Owner`)
- Live 1-line auto-narration preview + `idempotencyKey` generated per form session

- [ ] **Step 4: Rewrite `VendorsTab.tsx` as unified Accounts & Vendors hub and remove unused `SuppliersModal.tsx`**

- [ ] **Step 5: Verify TypeScript compilation**
Run: `node node_modules/typescript/bin/tsc --noEmit -p pos-frontend/tsconfig.json`
Expected: Zero TS errors.

- [ ] **Step 6: Commit Ticket 7**
```bash
git add pos-frontend/src/
git commit -m "feat(ui): build unified accounts & vendors dashboard, vendor form modal, and multi-unit purchase bill modal"
```

---

### Ticket 8: Frontend UI — Vendor Khata Ledger Drawer, Payment Settlement & Returns + Full Verification

**Files:**
- Create: `pos-frontend/src/components/admin/VendorPaymentModal.tsx` (Pay against specific bill or FIFO lump-sum, mode selector with Cash Drawer guard, overpayment advance indicator)
- Create: `pos-frontend/src/components/admin/VendorReturnModal.tsx` (Select items + qty + reason + optional cash drawer refund)
- Create: `pos-frontend/src/components/admin/VendorAccountDrawer.tsx` (Slide-over Vendor Profile with Date-Wise Ledger table, Date range filters, Type filter, `Load More` cursor pagination, Print Ledger, CSV Export, Bills tab with `Void` admin-password prompt, Linked Items & Legacy Restocks tab)
- Modify: `pos-frontend/src/components/admin/VendorsTab.tsx` (wire drawer + payment + return modals)

- [ ] **Step 1: Create `VendorPaymentModal.tsx` and `VendorReturnModal.tsx`**

- [ ] **Step 2: Create `VendorAccountDrawer.tsx` with Date-Wise Khata Ledger, Bills, and Linked Items**
Include:
- Sticky period summary strip (`Opening Balance`, `Total Purchases (Cr)`, `Total Paid/Returned (Dr)`, `Closing Balance`)
- Single-line auto-narration column (`truncate` with tooltip/expand for full details)
- `Export CSV` and `Print Statement` (`window.print()` print-clean ledger layout)
- `Void Bill` inline admin-password confirmation

- [ ] **Step 3: Wire drawer & modals into `VendorsTab.tsx`**

- [ ] **Step 4: Full Verification Gate**
Run:
1. `npm run build` (`tsc -b shared backend`)
2. `node node_modules/typescript/bin/tsc --noEmit -p pos-frontend/tsconfig.json`
3. `npm --workspace pos-frontend run build`
4. `npx vitest run shared/tests/vendorSchemas.test.ts backend/tests/vendorDomain.test.ts backend/tests/vendorPurchase.test.ts backend/tests/vendorPaymentsReturns.test.ts backend/tests/vendorLedgerQuery.test.ts backend/tests/inventoryVendorSync.test.ts`
5. `graphify update .`
Expected: All builds, typechecks, and vendor/AP ledger tests PASS cleanly.

- [ ] **Step 5: Commit Ticket 8**
```bash
git add pos-frontend/src/ graphify-out/
git commit -m "feat(ui): add vendor khata ledger drawer, payment settlement, purchase returns, and CSV/print export"
```

