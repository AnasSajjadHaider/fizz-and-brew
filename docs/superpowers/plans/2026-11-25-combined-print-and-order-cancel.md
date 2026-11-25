# Combined Receipt + KOT Print & Full Order Cancellation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Print both the Customer Receipt and Barista KOT together in one click on order payment, and add full `PAID` order cancellation (UI button + backend inventory/loyalty/shift-cash reversal).

**Architecture:** `ThermalSlipModal` + `printService` print both Receipt and KOT together in one action (two silent ESC/POS jobs in Electron; combined single print iframe in browser). On cancellation, `cancelOrder` checks `order.status === 'PAID'` inside `prisma.$transaction`, restores recipe/modifier ingredients via `RecipeDeductionService`, decrements customer visits/loyalty points, and marks `status: 'CANCELLED'` (which automatically excludes it from `Shift` cash/sales queries).

**Tech Stack:** TypeScript, Express, Prisma, React, Tailwind CSS, Vitest, Supertest.

**Spec:** User requirements (2026-11-25).

## Global Constraints
- `cancelOrder` requires a valid `SUPER_ADMIN` password (bcrypt) and a non-empty `reason`, logged in `OrderAuditLog`.
- Double-cancelling an already `CANCELLED` order returns `400`.
- Reversing a `PAID` order restores deducted ingredients atomically (`{ increment: qty }`) and never lets `Customer.totalVisits` or `Customer.loyaltyPoints` go below `0`.
- Printing Receipt + KOT in browser mode uses a single `printViaIframe` call so the cashier gets only one print dialog.

## Review Focus
- Cancelling a `PUNCHED` or `DRAFT` (unpaid) order must NOT increment inventory or decrement customer `totalVisits`/`loyaltyPoints` (since they were never deducted/awarded).
- Cancelling a `PAID` order must restore exact ingredient quantities including modifiers, and immediately reduce `Shift.expectedCash` and `totalSales`.
- Double-clicking `Cancel` or retrying must return `400 Order is already cancelled` without double-restoring stock.
- `printReceiptWithKOT` must gracefully fall back to `slipText` if `orderId` is missing.

---

### Task 1: Combined Receipt + KOT One-Click Printing

**Files:**
- Modify: `pos-frontend/src/services/printService.ts:45-70`
- Modify: `pos-frontend/src/components/ThermalSlipModal.tsx:120-165`
- Modify: `pos-frontend/src/pages/CashierPOS.tsx:480-545`

- [ ] **Step 1: Add `printReceiptWithKOT(orderId, width)` to `printService.ts`**
  - Fetches `api.getOrderReceiptPrint(orderId, width)` and `api.getOrderKOTPrint(orderId, width)` in parallel (`Promise.all`).
  - In Electron (`window.electronAPI`), sends both `escposBase64` payloads silently.
  - In browser, combines `receipt.text + '\n\n' + '------------------------------------------\n\n' + kot.text` into a single `printViaIframe` call.
- [ ] **Step 2: Update `ThermalSlipModal.tsx` & `CashierPOS.tsx`**
  - When `type === 'RECEIPT'` and `includeKot` prop is `true` (passed from `CashierPOS` on payment), `handlePrint` calls `printService.printReceiptWithKOT(orderId, width)`.

---

### Task 2: Backend `cancelOrder` Full Reversal (Stock, Loyalty, Shift Cash)

**Files:**
- Modify: `backend/src/controllers/orderController.ts:415-480`
- Test: `backend/tests/orderCancel.test.ts`

- [ ] **Step 1: Write failing test in `backend/tests/orderCancel.test.ts`**
  - Create order → pay (`collectPayment`) → verify stock decremented, `totalVisits`/`loyaltyPoints` incremented, `getActiveShift` `expectedCash` increased.
  - Call `POST /api/orders/:id/cancel` with admin password & reason → verify `200`, `status === 'CANCELLED'`, stock restored to original, `totalVisits`/`loyaltyPoints` restored, `expectedCash` restored, and second cancel returns `400`.
- [ ] **Step 2: Run test to verify it fails**
  - Run: `node node_modules/vitest/vitest.mjs run backend/tests/orderCancel.test.ts`
  - Expected: FAIL (stock not restored, double cancel returns 200).
- [ ] **Step 3: Implement full reversal in `orderController.ts` `cancelOrder`**
  - Fetch order with `items.productVariant.recipes.items` and `items.modifiers.modifier`.
  - Reject `400` if `order.status === 'CANCELLED'`.
  - Inside `prisma.$transaction`: if `order.status === 'PAID'`, compute `RecipeDeductionService.calculateDeductions(...)` and `increment` each ingredient in parallel; if `order.customerId`, decrement `totalVisits` and `loyaltyPoints` (clamped `>= 0`).
  - Update `status: 'CANCELLED'` and create `OrderAuditLog`.
- [ ] **Step 4: Run test to verify it passes**
  - Run: `node node_modules/vitest/vitest.mjs run backend/tests/orderCancel.test.ts`
  - Expected: PASS.

---

### Task 3: Admin `OrdersTab.tsx` Cancel Button & Modal

**Files:**
- Modify: `pos-frontend/src/components/admin/OrdersTab.tsx`

- [ ] **Step 1: Add `Cancel` button next to `Receipt` for non-cancelled orders**
- [ ] **Step 2: Add minimal Cancel Modal (`Reason`, `Admin Password`, `Back` / `Confirm`) calling `api.cancelOrder` and refreshing list**

---

### Task 4: Final Build & Knowledge Graph Sync

- [ ] **Step 1: Run `npm run build` and `npm --prefix pos-frontend run build`**
- [ ] **Step 2: Run `node node_modules/vitest/vitest.mjs run backend/tests/orderCancel.test.ts`**
- [ ] **Step 3: Run `graphify update .`**

