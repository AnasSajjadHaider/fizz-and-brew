# Punched Order Edit (Pre-Payment) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Allow `COUNTER` (Cashier), `SUPER_ADMIN` (Admin), and `WAITER` to edit, replace, or remove items on an unpaid `PUNCHED` order before payment, while marking both the order and every modified/added item with an `EDITED` badge.

**Architecture:** Because `PUNCHED` orders have not yet triggered recipe stock deduction or shift payment totals, editing happens via a single atomic `prisma.$transaction` (`PUT /api/orders/:id/items`) that diffs incoming items against existing `OrderItem` rows, recalculates `subtotal`/`discountAmount`/`grandTotal`, sets `isEdited = true` on the `Order` and changed/new `OrderItem`s, logs an `ORDER_EDITED` entry in `OrderAuditLog`, and bumps `activeOrdersVersion`. Role enforcement (`COUNTER`, `SUPER_ADMIN`, `WAITER` allowed; `BARISTA` blocked) is enforced at the Express route middleware.

**Tech Stack:** Prisma (Neon PostgreSQL), Express + Zod (`@fizz-and-brew/shared`), Vitest + Supertest, React + TypeScript + Tailwind CSS.

**Spec:** User request in conversation (`Fizz-brew-dev` branch): edit/replace/remove items on `PUNCHED` orders before payment; `COUNTER`, `SUPER_ADMIN`, and `WAITER` allowed; order-level and item-level `EDITED` badges; minimal DB load.

## Global Constraints

- Strictly target `Fizz-brew-dev` branch; never push to GitHub without explicit user instruction.
- Enforce `requireRole([UserRole.COUNTER, UserRole.SUPER_ADMIN, UserRole.WAITER])` on `PUT /api/orders/:id/items` (`BARISTA` must receive `403`).
- Only `status === 'PUNCHED'` orders can be edited; `DRAFT`, `PAID`, and `CANCELLED` orders must return `400`.
- An edited order must retain at least 1 item (Zod `.min(1)`); full cancellation continues to use `POST /api/orders/:id/cancel` with admin password.
- All order item updates, total recalculations, and `OrderAuditLog` writes must execute inside a single `prisma.$transaction` using indexed `orderId` lookups (no N+1 queries).
- Thermal slips (80mm / 42 cols, 58mm / 32 cols) must never wrap prices or overflow column widths when displaying `[EDITED]` tags.

## Review Focus

- **Unchanged items keep `isEdited = false`:** When a user edits 1 item on a 3-item order, only the modified/new item(s) get `isEdited: true`; the 2 untouched items remain `isEdited: false`.
- **Promotion discount recalculation:** If a `PERCENTAGE` promotion is attached to the order, `discountAmount` and `grandTotal` recalculate against the new `subtotal` (and drop to `0` if `newSubtotal < minOrderAmount`); if `FIXED_AMOUNT`, `discountAmount` is capped at `newSubtotal`.
- **Barista blocked:** `BARISTA` tokens calling `PUT /api/orders/:id/items` receive `403 Forbidden`.
- **Invalid/stale item ID or empty items array:** Passing `items: []` returns `400`; passing a non-existent `productVariantId` or `modifierId` returns `400` without mutating the order.
- **Concurrent payment race:** If the order was already `PAID` before the edit transaction runs, the transaction sees `existing.status !== 'PUNCHED'` and returns `400` cleanly without modifying items or totals.

---

### Task 1: Schema & Shared Validation (`isEdited` flags + `EditOrderItemsSchema`)

**Files:**
- Modify: `backend/prisma/schema.prisma:532-590`
- Modify: `shared/src/schemas.ts:75-80`
- Test: `backend/tests/orderEdit.test.ts`

**Interfaces:**
- Produces:
  - `Order.isEdited: Boolean @default(false)` in `backend/prisma/schema.prisma`
  - `OrderItem.isEdited: Boolean @default(false)` in `backend/prisma/schema.prisma`
  - `EditOrderItemInputSchema` and `EditOrderItemsSchema` exported from `@fizz-and-brew/shared` (`shared/src/schemas.ts`)

- [ ] **Step 1: Write the failing schema validation test**

Create `backend/tests/orderEdit.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { EditOrderItemsSchema } from '@fizz-and-brew/shared';

describe('EditOrderItemsSchema', () => {
  it('accepts valid items with optional existing item id', () => {
    const res = EditOrderItemsSchema.safeParse({
      items: [
        { id: 'item-1', productVariantId: 'var-1', quantity: 2, modifierIds: ['mod-1'], notes: 'Less ice' },
        { productVariantId: 'var-2', quantity: 1, modifierIds: [] },
      ],
      reason: 'Customer switched coffee',
    });
    expect(res.success).toBe(true);
  });

  it('rejects empty items array', () => {
    const res = EditOrderItemsSchema.safeParse({ items: [] });
    expect(res.success).toBe(false);
  });

  it('rejects non-positive quantity', () => {
    const res = EditOrderItemsSchema.safeParse({
      items: [{ productVariantId: 'var-1', quantity: 0, modifierIds: [] }],
    });
    expect(res.success).toBe(false);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test --workspace=backend -- tests/orderEdit.test.ts`
Expected: FAIL with `EditOrderItemsSchema` not exported from `@fizz-and-brew/shared`.

- [ ] **Step 3: Add `isEdited` to `Order` and `OrderItem` in `backend/prisma/schema.prisma` and add `EditOrderItemsSchema` to `shared/src/schemas.ts`**

In `backend/prisma/schema.prisma`:
- Add `isEdited Boolean @default(false)` to `model Order` (near `kotPrintedAt`).
- Add `isEdited Boolean @default(false)` to `model OrderItem` (near `notes`).

In `shared/src/schemas.ts`:
- Add `EditOrderItemInputSchema` extending `OrderItemInputSchema` with `id: z.string().min(1).optional()`.
- Add `EditOrderItemsSchema = z.object({ items: z.array(EditOrderItemInputSchema).min(1, 'Order must contain at least 1 item'), reason: z.string().trim().max(250).optional() })` and export `type EditOrderItemsInput = z.infer<typeof EditOrderItemsSchema>`.

- [ ] **Step 4: Push Prisma schema / generate client and run test**

Run:
```bash
npm run prisma:generate --workspace=backend
npm run build --workspace=shared
npm test --workspace=backend -- tests/orderEdit.test.ts
```
Expected: PASS (3 tests passing). *(Note: run `npx prisma db push` against dev DB when applying to Neon/Postgres.)*

- [ ] **Step 5: Commit**

```bash
git add backend/prisma/schema.prisma shared/src/schemas.ts backend/tests/orderEdit.test.ts
git commit -m "feat(order): add isEdited flags to schema and EditOrderItemsSchema"
```

---

### Task 2: Backend `PUT /api/orders/:id/items` Endpoint & Diff Logic

**Files:**
- Modify: `backend/src/controllers/orderController.ts:13-64,995-1007,1215-1370`
- Modify: `backend/src/routes/api.ts:88-96,218-224`
- Test: `backend/tests/orderEdit.test.ts`

**Interfaces:**
- Consumes: `EditOrderItemsSchema` from `@fizz-and-brew/shared`, `ORDER_ITEMS_RESPONSE_SELECT`, `DiscountService.calculateDiscount`, `readyOrderIds`, `collectedOrderIds`, `bumpActiveOrdersVersion`
- Produces:
  - `editOrderItems(req: Request, res: Response)` in `backend/src/controllers/orderController.ts`
  - `PUT /api/orders/:id/items` protected by `requireAuth, requireRole([UserRole.COUNTER, UserRole.SUPER_ADMIN, UserRole.WAITER])` in `backend/src/routes/api.ts`
  - `isEdited: true` included in `ORDER_ITEMS_RESPONSE_SELECT`, `getActiveOrders`, `getShiftOrders`, and `getOrders` (admin)

- [ ] **Step 1: Write failing integration tests for `PUT /api/orders/:id/items`**

Append to `backend/tests/orderEdit.test.ts` (mocking `prisma` or using the repo's supertest pattern from `tests/orderCancel.test.ts`):
- `returns 403 when BARISTA calls PUT /api/orders/:id/items`
- `allows COUNTER, SUPER_ADMIN, and WAITER to call PUT /api/orders/:id/items`
- `returns 400 when order status is PAID or CANCELLED`
- `replaces/updates items on PUNCHED order, sets Order.isEdited=true, marks only changed/new OrderItem.isEdited=true, keeps unchanged items isEdited=false, recalculates subtotal & grandTotal, and writes ORDER_EDITED audit log`
- `recalculates PERCENTAGE promotion discount when subtotal changes`

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test --workspace=backend -- tests/orderEdit.test.ts`
Expected: FAIL (route `PUT /api/orders/:id/items` returns 404).

- [ ] **Step 3: Implement `editOrderItems` in `backend/src/controllers/orderController.ts` and wire route in `backend/src/routes/api.ts`**

Implementation details for `editOrderItems`:
1. Validate `req.body` with `EditOrderItemsSchema.safeParse(req.body)`. Return `400` on failure.
2. Fetch referenced `productVariant`s (active/valid) and `modifier`s outside the transaction (same pattern as `addOrderItems`), returning `400` if any variant or modifier ID is invalid.
3. Inside `prisma.$transaction`:
   - Load `existing` order with `items: { include: { modifiers: true } }`.
   - If `!existing`, return `404`. If `existing.status !== 'PUNCHED'`, return `400` (`Only unpaid PUNCHED orders can be edited`).
   - Build a map of `existing.items` by `id`.
   - For each incoming item:
     - Compute `unitPrice` and `subtotal` from DB variant price + modifier extraPrices.
     - Determine `itemIsEdited`:
       - If `incoming.id` exists in `existingItemMap`: compare `productVariantId`, `quantity`, `(notes || null)`, and sorted `modifierIds`. If identical, preserve `existingItem.isEdited`; otherwise `true`.
       - If no matching `incoming.id`: `true`.
   - Replace order items cleanly (`tx.orderItem.deleteMany({ where: { orderId: id } })` then `items: { create: ... }` inside `tx.order.update`, OR update/create/delete — `deleteMany` + `create` inside the single transaction is atomic, simple, and handles swapped variants/modifiers with zero orphan rows).
   - Recalculate `newSubtotal`, `newDiscountAmount` (re-run `DiscountService.calculateDiscount` for `PERCENTAGE` promo; cap `FIXED_AMOUNT` at `newSubtotal`), and `newGrandTotal = Math.max(0, newSubtotal - newDiscountAmount)`.
   - Update `Order` with `subtotal`, `discountAmount`, `grandTotal`, `isEdited: true`, `kotPrintedAt: new Date()`.
   - Create `OrderAuditLog` with `orderId: id`, `action: 'ORDER_EDITED'`, `performedByUserId: req.user!.userId`, `reason: parsed.data.reason || 'Order items edited before payment'`.
4. Clear `readyOrderIds.delete(id)`, `collectedOrderIds.delete(id)`, call `bumpActiveOrdersVersion()`, and return `{ order: { ...result.updatedOrder, isReady: false, isCollected: false } }`.
5. Include `isEdited: true` in `ORDER_ITEMS_RESPONSE_SELECT.items.select`, `getActiveOrders`, `getShiftOrders`, and `getOrders`.
6. Register `router.put('/orders/:id/items', requireAuth, requireRole([UserRole.COUNTER, UserRole.SUPER_ADMIN, UserRole.WAITER]), editOrderItems);` in `backend/src/routes/api.ts`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test --workspace=backend -- tests/orderEdit.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add backend/src/controllers/orderController.ts backend/src/routes/api.ts backend/tests/orderEdit.test.ts
git commit -m "feat(order): implement PUT /orders/:id/items for COUNTER and SUPER_ADMIN"
```

---

### Task 3: Thermal KOT & Receipt `[EDITED]` Tagging

**Files:**
- Modify: `shared/src/types.ts` (add optional `isEdited?: boolean` to `PrintOrderData` and its item type)
- Modify: `backend/src/services/EscPosGenerator.ts`
- Modify: `pos-frontend/src/utils/escpos.ts` (or wherever frontend KOT/receipt formatting lives)
- Test: `backend/tests/escPosGenerator.test.ts`

**Interfaces:**
- Consumes: `isEdited?: boolean` on order & items
- Produces: `[EDITED]` header marker on KOT/Receipt when `order.isEdited` is true, and `*EDITED` / `[EDITED]` suffix on item name when `item.isEdited` is true, strictly fitting 32-col (58mm) and 42-col (80mm) widths.

- [ ] **Step 1: Write failing test in `backend/tests/escPosGenerator.test.ts`**

Add test verifying that when `order.isEdited = true` and one item has `isEdited = true`, `EscPosGenerator.generateKot(...)` includes `EDITED` on the header and on the edited item line, and every line respects max column width (`<= 42` for 80mm, `<= 32` for 58mm).

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test --workspace=backend -- tests/escPosGenerator.test.ts`
Expected: FAIL (does not output `EDITED`).

- [ ] **Step 3: Update `PrintOrderData` and `EscPosGenerator.ts`**

- Add `isEdited?: boolean` to `PrintOrderData` and `PrintOrderData['items'][number]` in `shared/src/types.ts`.
- In `backend/src/services/EscPosGenerator.ts` (and `pos-frontend/src/utils/escpos.ts` if duplicated):
  - When `order.isEdited` is true, print `*** EDITED ORDER ***` centered in KOT header.
  - When `item.isEdited` is true, append ` [EDITED]` to item label (wrapped/truncated safely within column width so prices never wrap).

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test --workspace=backend -- tests/escPosGenerator.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add shared/src/types.ts backend/src/services/EscPosGenerator.ts pos-frontend/src/utils/escpos.ts backend/tests/escPosGenerator.test.ts
git commit -m "feat(print): show EDITED tag on KOT and receipt for edited orders and items"
```

---

### Task 4: Frontend API, Edit Mode (Cashier & Waiter), and `EDITED` Badges (POS, Waiter & Admin)

**Files:**
- Modify: `pos-frontend/src/services/api.ts:272-278`
- Modify: `pos-frontend/src/components/pos/PosOrdersModal.tsx:10-25,170-245`
- Modify: `pos-frontend/src/pages/CashierPOS.tsx`
- Modify: `pos-frontend/src/pages/WaiterTablet.tsx`
- Modify: `pos-frontend/src/components/admin/OrdersTab.tsx`

**Interfaces:**
- Consumes: `PUT /api/orders/:id/items` via `api.editOrderItems(id, items, reason?)`
- Produces:
  - `api.editOrderItems` in `pos-frontend/src/services/api.ts`
  - `onEditOrder?: (order: any) => void` prop in `PosOrdersModal.tsx` (renders `Edit` button only when provided)
  - Order-level `EDITED` badge and item-level `EDITED` badge in `PosOrdersModal.tsx` and `OrdersTab.tsx`
  - Full pre-payment edit flow in `CashierPOS.tsx` (loads existing `PUNCHED` order items with their `existingOrderItemId` into the cart, allows qty change, item removal, replacement, or adding new items, and saves via `api.editOrderItems`)

- [ ] **Step 1: Add `editOrderItems` to `pos-frontend/src/services/api.ts`**

Add:
```ts
editOrderItems: (id: string, items: any[], reason?: string) =>
  request<{ order: any }>(`/orders/${id}/items`, {
    method: 'PUT',
    body: JSON.stringify({ items, reason }),
  }),
```

- [ ] **Step 2: Update `PosOrdersModal.tsx` with `Edit` button & `EDITED` badges**

- Add `onEditOrder?: (order: any) => void` to `PosOrdersModalProps`.
- In order header badges, if `order.isEdited`, render an amber/orange `EDITED` badge (`bg-orange-100 text-orange-800 border-orange-300`).
- Render item list with per-item `EDITED` pill when `item.isEdited` is true.
- In `activeTab === 'PUNCHED'` action buttons, if `onEditOrder` is provided, render an `Edit` button (`Pencil` icon) next to `Add`.

- [ ] **Step 3: Wire `EDIT` mode in `CashierPOS.tsx` and `WaiterTablet.tsx`**

- Track `editingMode: 'ADD' | 'EDIT'` alongside `editingOrder` in both `CashierPOS.tsx` and `WaiterTablet.tsx`.
- When `Edit` is triggered on a `PUNCHED` order:
  - Map `order.items` into `CartItem[]` preserving `existingOrderItemId: item.id`, `productVariantId`, `productName`, `variantName`, `unitPrice`, `quantity`, `modifiers`, `notes`.
  - Set `editingOrder(order)`, `editingMode('EDIT')`, `orderType`, `tableNumber`, and close the orders drawer/modal.
- In the cart header banner, show `Editing Order #Token` with `Cancel Edit` button.
- On submit (`Save Changes` / `Save & Print KOT`): call `api.editOrderItems(targetEditOrder.id, itemsPayload)` (passing `id: item.existingOrderItemId` when present), update `punchedOrders` / `activeOrders` and `shiftOrders`, and display `EDITED` badges on the order and modified items in `WaiterTablet.tsx` active orders drawer as well.

- [ ] **Step 4: Update `OrdersTab.tsx` (Admin Dashboard) to show `EDITED` badges**

- Add `isEdited?: boolean` to `AdminOrder` and `AdminOrderItem` types in `OrdersTab.tsx`.
- Show `EDITED` badge on the order row/header when `order.isEdited` is true.
- Show `EDITED` pill next to each item where `item.isEdited` is true inside the expanded order details.

- [ ] **Step 5: Verify frontend build & backend test suite**

Run:
```bash
npm run build --workspace=pos-frontend
npm test --workspace=backend
```
Expected: Frontend Vite/TypeScript build succeeds with 0 errors; all backend tests pass.

- [ ] **Step 6: Update graphify & commit**

Run:
```bash
graphify update .
git add pos-frontend/src/services/api.ts pos-frontend/src/components/pos/PosOrdersModal.tsx pos-frontend/src/pages/CashierPOS.tsx pos-frontend/src/pages/WaiterTablet.tsx pos-frontend/src/components/admin/OrdersTab.tsx
git commit -m "feat(pos-frontend): add pre-payment order editing for cashier/admin with EDITED badges"
```

