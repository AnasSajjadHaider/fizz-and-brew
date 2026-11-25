# Token Number Consistency Fix Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Guarantee that the Token `#` shown on screen and printed on slips/KOTs never jumps, mismatches, or drifts from the database `dailyTokenNumber`.

**Root Causes Found (Phase 1 Investigation):**
1. **Frontend vs. Backend Formula Mismatch:** `CashierPOS.tsx` computed the optimistic token as `activeShift.ordersCount + 1` (which only counts `PAID` orders in the shift = `6 + 1 = 7`), while the backend incremented `Shift.tokenCounter` (`33`). For `FB-1037`, the database saved `dailyTokenNumber: 33`, but the instant slip preview rendered `Token: #7` before the API response updated it.
2. **Test Pollution of Live `Shift.tokenCounter`:** Integration tests (`tax.test.ts`, `loyalty.test.ts`, `orderCancel.test.ts`) reused the live `OPEN` shift without restoring `tokenCounter`, causing gaps (`#29 → #32 → #33`) when test orders were created and deleted.

**Architecture:** Expose `nextTokenNumber: shift.tokenCounter + 1` directly from `getActiveShift` / `openShift` in `shiftController.ts`, use `activeShift.nextTokenNumber` in `CashierPOS.tsx` for instant slip rendering, and ensure integration tests restore `Shift.tokenCounter` on cleanup.

**Tech Stack:** TypeScript, Prisma, Express, React, Vitest.

---

### Task 1: Expose `nextTokenNumber` from Shift API & Use It in `CashierPOS.tsx`

**Files:**
- Modify: `backend/src/controllers/shiftController.ts:105-160`
- Modify: `pos-frontend/src/pages/CashierPOS.tsx:465-555`

- [ ] **Step 1: Add `nextTokenNumber: shift.tokenCounter + 1` in `shiftController.ts` (`openShift` and `getActiveShift`)**
- [ ] **Step 2: Use `activeShift?.nextTokenNumber || 1` in `CashierPOS.tsx` (`handleCompletePayment` & `handlePunchKOT`)**
  - Replace `activeShift?.ordersCount ? activeShift.ordersCount + 1 : 1` with `activeShift?.nextTokenNumber || 1`.

---

### Task 2: Prevent Test Suites from Mutating Live `Shift.tokenCounter`

**Files:**
- Modify: `backend/tests/tax.test.ts`
- Modify: `backend/tests/loyalty.test.ts`
- Modify: `backend/tests/orderCancel.test.ts`

- [ ] **Step 1: Snapshot `activeShift.tokenCounter` in `beforeAll` and restore it in `afterAll` in all 3 test files**

---

### Task 3: Verification

- [ ] **Step 1: Run `npm run build` and `npm --prefix pos-frontend run build`**
- [ ] **Step 2: Run `node node_modules/vitest/vitest.mjs run backend/tests/tax.test.ts backend/tests/orderCancel.test.ts`**
- [ ] **Step 3: Verify `Shift.tokenCounter` in DB is untouched after tests & `graphify update .`**

