# Fizz & Brew - Core System Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build an absolutely free ($0/month), zero-sync-conflict, keyboard-first Coffee Shop POS, Inventory, Shift Accounting, and Dual-Screen Customer Display system for Fizz & Brew using Node.js, Express, Neon Cloud PostgreSQL (Prisma ORM), React, Tailwind CSS, and Electron.

**Architecture:** Layered headless REST API (Neon PostgreSQL $\to$ Prisma Repository $\to$ Pure Domain Calculation Services $\to$ Express Controllers) consumed by an Electron Desktop App on the Counter PC (with HDMI dual-screen `/customer-display` synced via `BroadcastChannel` and silent USB ESC/POS thermal printing), a responsive mobile PWA on the Waiter tablet, and a customer-facing public Website on Vercel.

**Tech Stack:** TypeScript, Node.js (Express), Neon Serverless PostgreSQL, Prisma ORM, Vitest, React, Tailwind CSS, Electron.

**Spec:** [docs/SYSTEM_REQUIREMENTS.md](file:///e:/open-code-vibecode/Fizz&Brew/docs/SYSTEM_REQUIREMENTS.md) and module specs [docs/modules/](file:///e:/open-code-vibecode/Fizz&Brew/docs/modules/).

## Global Constraints

- **Language:** English ONLY across all code, UI buttons, dialogs, receipts, and errors. Zero Urdu/Roman Urdu.
- **UI Copy Economy:** 1-2 words per button/label maximum (`Pay`, `Void`, `Hold`, `Add`, `Save`, `KOT`, `Cash`, `Card`). No paragraphs or explanatory text.
- **Visual Palette:** Strict 3-color light theme only: Warm Off-White (`#FAF7F2`), Charcoal Black (`#111111`), Slate Grey (`#71717A` / `#E4E0D7`). Zero rainbow buttons.
- **Navigation:** 100% operable via `Enter`, Arrow keys, and function keys (`F1`-`F12`). Zero mouse dependency.
- **Data Model:** Centralized PostgreSQL database (Single source of truth) with zero two-way offline-sync complexity.
- **Quality Bar:** Test-Driven Development (TDD) on all domain calculations before building endpoints. Zero error tolerance.

## Review Focus

1. **Fractional ingredient deduction:** Decimal floating point errors in unit conversion (e.g. 35 ml milk vs 12,000 ml carton) causing inventory drifts over thousands of orders. Must use integer basis or precise decimals (`Decimal.js` / Prisma `Decimal`).
2. **Split tender drawer accounting:** An order paid PKR 1,000 in Cash and PKR 1,500 by Card must add exactly PKR 1,000 to expected cash, never the full PKR 2,500 grand total.
3. **Shift variance math:** Cashier entering counted physical cash must accurately compute `Variance = Counted - (Float + CashSales + CashIn - CashOut)` without sign inversion bugs.
4. **Out-of-stock soft warning:** Order punch must succeed even if inventory stock is $\le 0$, transitioning stock to negative balance without throwing unhandled exceptions.
5. **Admin Password verification lock:** Custom discounts and cancellations must be rejected if an invalid Admin Password is supplied, with zero bypass paths.

---

### Task 1: Workspace Monorepo Scaffolding & Tooling

**Files:**
- Create: `package.json`
- Create: `tsconfig.base.json`
- Create: `backend/package.json`
- Create: `backend/tsconfig.json`
- Create: `shared/package.json`
- Create: `shared/tsconfig.json`
- Create: `pos-frontend/package.json`

**Interfaces:**
- Produces: Monorepo workspace configuration connecting `shared`, `backend`, and `pos-frontend`.

- [ ] **Step 1: Create root monorepo `package.json` with npm workspaces**
Define root workspace scripts (`build`, `test`, `dev`) and dependencies.

- [ ] **Step 2: Create `tsconfig.base.json`**
Configure strict TypeScript compiler options (`strict: true`, `target: ES2022`, `moduleResolution: NodeNext`).

- [ ] **Step 3: Scaffold `shared/` package**
Create `shared/package.json` and `shared/tsconfig.json` for common types and Zod schemas.

- [ ] **Step 4: Scaffold `backend/` package**
Create `backend/package.json` with Express, Prisma, Vitest, Zod, bcrypt, jsonwebtoken, cors.

- [ ] **Step 5: Verify workspace linking**
Run: `npm install`
Expected: Clean package installation with linked workspaces.

- [ ] **Step 6: Commit**
```bash
git add package.json tsconfig.base.json shared/ backend/
git commit -m "chore: scaffold monorepo workspace structure"
```

---

### Task 2: Shared Types, Enums & Validation Schemas (`shared`)

**Files:**
- Create: `shared/src/enums.ts`
- Create: `shared/src/types.ts`
- Create: `shared/src/schemas.ts`
- Create: `shared/src/index.ts`
- Test: `shared/tests/schemas.test.ts`

**Interfaces:**
- Produces:
  - Enums: `UserRole`, `OrderStatus`, `OrderType`, `PaymentMethod`, `CashMovementType`, `DiscountType`.
  - Schemas: `LoginSchema`, `VerifyPinSchema`, `CreateOrderSchema`, `CashMovementSchema`, `CloseShiftSchema`.

- [ ] **Step 1: Write failing schema tests in `shared/tests/schemas.test.ts`**
```typescript
import { describe, it, expect } from 'vitest';
import { CreateOrderSchema, CashMovementSchema } from '../src/schemas';

describe('Shared Zod Schemas', () => {
  it('validates a valid order payload', () => {
    const valid = {
      orderType: 'DINE_IN',
      tableNumber: 'T-01',
      items: [{ productVariantId: 'var-1', quantity: 2, modifierIds: [] }]
    };
    expect(CreateOrderSchema.safeParse(valid).success).toBe(true);
  });

  it('rejects cash movement with negative amount', () => {
    const invalid = { type: 'CASH_OUT', amount: -500, reason: 'Lunch' };
    expect(CashMovementSchema.safeParse(invalid).success).toBe(false);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**
Run: `npm run test --workspace=shared`
Expected: FAIL (schemas not defined).

- [ ] **Step 3: Implement enums, types, and Zod schemas in `shared/src/`**
Implement `enums.ts`, `types.ts`, and `schemas.ts` with strict validation.

- [ ] **Step 4: Run test to verify it passes**
Run: `npm run test --workspace=shared`
Expected: PASS.

- [ ] **Step 5: Commit**
```bash
git add shared/
git commit -m "feat(shared): implement domain enums, types and zod schemas"
```

---

### Task 3: PostgreSQL Database Schema & Prisma Setup (`backend`)

**Files:**
- Create: `backend/prisma/schema.prisma`
- Create: `backend/prisma/seed.ts`
- Create: `backend/src/db/prisma.ts`

**Interfaces:**
- Produces: Prisma Client with models: `User`, `Shift`, `CashMovement`, `Unit`, `Ingredient`, `Supplier`, `Product`, `ProductVariant`, `Recipe`, `RecipeItem`, `ModifierGroup`, `Modifier`, `Order`, `OrderItem`, `Promotion`, `OrderAuditLog`.

- [ ] **Step 1: Write `backend/prisma/schema.prisma`**
Include all relational tables, foreign keys, indexes, and decimal types.

- [ ] **Step 2: Generate Prisma Client**
Run: `npx prisma generate --schema=backend/prisma/schema.prisma`
Expected: Generated Prisma Client successfully.

- [ ] **Step 3: Write `backend/prisma/seed.ts`**
Seed initial units (`ml`, `g`, `pcs`, `L`, `kg`), categories (`Hot Coffee`, `Iced Coffee`, `Frappes`, `Fizz & Sodas`), default Admin (PIN `1234`), Cashier, Waiter, and a demo Frappe recipe.

- [ ] **Step 4: Test Prisma Client initialization**
Create `backend/tests/prisma.test.ts` to assert Prisma Client initializes with expected model delegates.
Run: `npm run test --workspace=backend`
Expected: PASS.

- [ ] **Step 5: Commit**
```bash
git add backend/prisma backend/src/db
git commit -m "feat(backend): configure prisma schema and database seed"
```

---

### Task 4: Unit Conversion & Recipe Stock Deduction Engine (TDD)

**Files:**
- Create: `backend/src/services/UnitConversionService.ts`
- Create: `backend/src/services/RecipeDeductionService.ts`
- Test: `backend/tests/unitConversion.test.ts`
- Test: `backend/tests/recipeDeduction.test.ts`

**Interfaces:**
- Produces:
  - `UnitConversionService.toBaseUnit(quantity: number, multiplier: number): number`
  - `RecipeDeductionService.calculateDeductions(orderItems: OrderItemWithRecipe[]): Map<string, number>`

- [ ] **Step 1: Write failing tests for Unit Conversion in `backend/tests/unitConversion.test.ts`**
```typescript
import { describe, it, expect } from 'vitest';
import { UnitConversionService } from '../src/services/UnitConversionService';

describe('UnitConversionService', () => {
  it('converts 1.5 Liters to 1500 ml using multiplier 1000', () => {
    expect(UnitConversionService.toBaseUnit(1.5, 1000)).toBe(1500);
  });
  it('converts 250 grams to 0.25 kg using multiplier 1000', () => {
    expect(UnitConversionService.fromBaseUnit(250, 1000)).toBe(0.25);
  });
});
```

- [ ] **Step 2: Write failing tests for Recipe Deduction in `backend/tests/recipeDeduction.test.ts`**
```typescript
describe('RecipeDeductionService', () => {
  it('calculates total ingredient deductions for 2 Regular Frappes + Extra Espresso Shot', () => {
    // 2 x (35ml milk, 110g ice, 30g powder) + 1 x (18g coffee beans)
    const result = RecipeDeductionService.calculateDeductions(sampleOrderItems);
    expect(result.get('milk_id')).toBe(70);
    expect(result.get('ice_id')).toBe(220);
    expect(result.get('powder_id')).toBe(60);
    expect(result.get('coffee_bean_id')).toBe(18);
  });
});
```

- [ ] **Step 3: Run tests to verify they fail**
Run: `npm run test --workspace=backend`
Expected: FAIL.

- [ ] **Step 4: Implement `UnitConversionService` and `RecipeDeductionService`**
Write clean, robust math with floating point rounding safeguards.

- [ ] **Step 5: Run tests to verify they pass**
Run: `npm run test --workspace=backend`
Expected: PASS.

- [ ] **Step 6: Commit**
```bash
git add backend/src/services backend/tests
git commit -m "feat(backend): implement unit conversion and recipe deduction engines with unit tests"
```

---

### Task 5: Cash Drawer Math & Shift Reconciliation Service (TDD)

**Files:**
- Create: `backend/src/services/ShiftAccountingService.ts`
- Test: `backend/tests/shiftAccounting.test.ts`

**Interfaces:**
- Produces:
  - `ShiftAccountingService.calculateExpectedCash(params: ShiftTotals): number`
  - `ShiftAccountingService.reconcileShift(params: ShiftReconciliationParams): ShiftReconciliationResult`

- [ ] **Step 1: Write failing tests in `backend/tests/shiftAccounting.test.ts`**
```typescript
describe('ShiftAccountingService', () => {
  it('calculates expected cash: Float 5000 + CashSales 12000 + CashIn 500 - CashOut 800 = 16700', () => {
    const expected = ShiftAccountingService.calculateExpectedCash({
      openingFloat: 5000,
      cashSales: 12000,
      cashIn: 500,
      cashOut: 800,
    });
    expect(expected).toBe(16700);
  });

  it('correctly reports SHORT variance when counted cash is less than expected', () => {
    const result = ShiftAccountingService.reconcileShift({
      openingFloat: 5000,
      cashSales: 12000,
      cashIn: 0,
      cashOut: 500,
      countedCash: 16000, // Expected = 16500
    });
    expect(result.expectedCash).toBe(16500);
    expect(result.variance).toBe(-500);
    expect(result.status).toBe('SHORT');
  });

  it('correctly handles split payment cash portion only', () => {
    // Total order 2500: 1000 Cash, 1500 Card
    const cashPortion = ShiftAccountingService.extractCashSales([
      { paymentMethod: 'SPLIT', amountPaidCash: 1000, amountPaidCard: 1500 },
      { paymentMethod: 'CASH', amountPaidCash: 2000, amountPaidCard: 0 }
    ]);
    expect(cashPortion).toBe(3000);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**
Run: `npm run test --workspace=backend`
Expected: FAIL.

- [ ] **Step 3: Implement `ShiftAccountingService`**
Implement the mathematical logic with exact variance classifications (`BALANCED`, `OVER`, `SHORT`).

- [ ] **Step 4: Run test to verify it passes**
Run: `npm run test --workspace=backend`
Expected: PASS.

- [ ] **Step 5: Commit**
```bash
git add backend/src/services/ShiftAccountingService.ts backend/tests/shiftAccounting.test.ts
git commit -m "feat(backend): implement shift accounting and cash drawer reconciliation with tests"
```

---

### Task 6: Order Lifecycle State Machine & Discount Service (TDD)

**Files:**
- Create: `backend/src/services/OrderLifecycleService.ts`
- Create: `backend/src/services/DiscountService.ts`
- Test: `backend/tests/orderLifecycle.test.ts`
- Test: `backend/tests/discount.test.ts`

**Interfaces:**
- Produces:
  - `DiscountService.applyDiscount(subtotal: number, promo: Promotion): DiscountResult`
  - `OrderLifecycleService.transition(currentStatus: OrderStatus, action: OrderAction, isAdminPinVerified: boolean): OrderStatus`

- [ ] **Step 1: Write failing tests in `backend/tests/orderLifecycle.test.ts` and `discount.test.ts`**
Test state transitions: `DRAFT -> PUNCHED -> PAID`. Assert that `PAID -> CANCELLED` fails without `isAdminPinVerified = true`.
Test percentage and fixed discount calculations with boundaries.

- [ ] **Step 2: Run tests to verify they fail**
Run: `npm run test --workspace=backend`
Expected: FAIL.

- [ ] **Step 3: Implement `OrderLifecycleService` and `DiscountService`**
Implement guarded state transitions and coupon calculations.

- [ ] **Step 4: Run tests to verify they pass**
Run: `npm run test --workspace=backend`
Expected: PASS.

- [ ] **Step 5: Commit**
```bash
git add backend/src/services backend/tests
git commit -m "feat(backend): implement order state machine and discount calculation with tests"
```

---

### Task 7: Express REST API, Auth & Security PIN Middleware

**Files:**
- Create: `backend/src/app.ts`
- Create: `backend/src/middleware/auth.ts`
- Create: `backend/src/middleware/adminPin.ts`
- Create: `backend/src/controllers/authController.ts`
- Create: `backend/src/controllers/shiftController.ts`
- Create: `backend/src/controllers/orderController.ts`
- Create: `backend/src/controllers/inventoryController.ts`
- Create: `backend/src/routes/api.ts`
- Test: `backend/tests/api.integration.test.ts`

**Interfaces:**
- Produces:
  - `POST /api/auth/login`
  - `POST /api/auth/verify-admin-pin`
  - `POST /api/shifts/open`, `POST /api/shifts/cash-movement`, `POST /api/shifts/close`
  - `POST /api/orders`, `POST /api/orders/:id/punch`, `POST /api/orders/:id/pay`, `POST /api/orders/:id/cancel`
  - `GET /api/inventory`, `POST /api/inventory/availability` (1-click out-of-stock toggle)

- [ ] **Step 1: Write failing integration test in `backend/tests/api.integration.test.ts`**
Using `supertest`, test login with valid credentials, verify PIN verification endpoint, and verify role-based protection.

- [ ] **Step 2: Run test to verify it fails**
Run: `npm run test --workspace=backend`
Expected: FAIL.

- [ ] **Step 3: Implement Express app, middleware, and controllers**
Wire controllers to domain services and Prisma models with Zod request validation.

- [ ] **Step 4: Run integration test to verify it passes**
Run: `npm run test --workspace=backend`
Expected: PASS.

- [ ] **Step 5: Commit**
```bash
git add backend/src backend/tests
git commit -m "feat(backend): implement express rest api, jwt auth and admin pin middleware"
```

---

### Task 8: POS Frontend - 3-Color Theme & Keyboard Navigation Engine

**Files:**
- Create: `pos-frontend/tailwind.config.js`
- Create: `pos-frontend/src/hooks/useKeyboardNav.ts`
- Create: `pos-frontend/src/components/pos/ProductGrid.tsx`
- Create: `pos-frontend/src/components/pos/CartSidebar.tsx`
- Create: `pos-frontend/src/components/pos/TenderModal.tsx`
- Create: `pos-frontend/src/pages/CashierPOSPage.tsx`
- Test: `pos-frontend/tests/keyboardNav.test.ts`

**Interfaces:**
- Produces:
  - Strict 3-color palette (`bg-[#FAF7F2]`, `text-[#111111]`, `border-[#E4E0D7]`).
  - Keyboard hook listening to `Enter`, `Arrow keys`, `F1-F12`, `Esc`.
  - 1-2 word button labels.

- [ ] **Step 1: Configure Tailwind with strict 3-color palette**
Define theme colors: `cafe-bg: '#FAF7F2'`, `cafe-black: '#111111'`, `cafe-grey: '#71717A'`, `cafe-border: '#E4E0D7'`.

- [ ] **Step 2: Implement `useKeyboardNav.ts`**
Listen to keyboard events: `ArrowUp`/`ArrowDown`/`ArrowLeft`/`ArrowRight` for grid items, `Enter` to select/confirm, `F12` for Pay modal, `Esc` to close.

- [ ] **Step 3: Build `ProductGrid`, `CartSidebar`, and `TenderModal`**
Build touch-friendly (48px+ targets) and keyboard-navigable components with ultra-minimal copy.

- [ ] **Step 4: Write component test for keyboard navigation**
Run: `npm run test --workspace=pos-frontend`
Expected: PASS.

- [ ] **Step 5: Commit**
```bash
git add pos-frontend/
git commit -m "feat(pos-frontend): implement 3-color theme, keyboard navigation and cashier pos components"
```

---

### Task 9: Real-Time Customer Display Route (`/customer-display`)

**Files:**
- Create: `pos-frontend/src/pages/CustomerDisplayPage.tsx`
- Create: `pos-frontend/src/services/displaySync.ts`
- Test: `pos-frontend/tests/displaySync.test.ts`

**Interfaces:**
- Produces:
  - `BroadcastChannel("fizz_brew_display")` sync service.
  - Dedicated lightweight `/customer-display` view showing live cart items, modifiers, totals, and thank-you screen.

- [ ] **Step 1: Implement `displaySync.ts` using `BroadcastChannel`**
Broadcast cart update payloads from Cashier POS to Customer Display locally without server overhead.

- [ ] **Step 2: Build `CustomerDisplayPage.tsx`**
Aesthetic, minimal high-contrast display with idle brand state, active order state, and payment completion state.

- [ ] **Step 3: Verify broadcast communication in test**
Run: `npm run test --workspace=pos-frontend`
Expected: PASS.

- [ ] **Step 4: Commit**
```bash
git add pos-frontend/src/pages/CustomerDisplayPage.tsx pos-frontend/src/services/displaySync.ts
git commit -m "feat(pos-frontend): implement customer facing display with broadcastchannel sync"
```

---

### Task 10: ESC/POS Thermal Printing & Electron Desktop Wrapper

**Files:**
- Create: `backend/src/services/EscPosGenerator.ts`
- Create: `pos-frontend/electron/main.ts`
- Create: `pos-frontend/electron/preload.ts`
- Test: `backend/tests/escPosGenerator.test.ts`

**Interfaces:**
- Produces:
  - `EscPosGenerator.generateKOT(order: OrderWithItems): Buffer`
  - `EscPosGenerator.generateReceipt(order: OrderWithItems): Buffer`
  - Electron main process launching Cashier POS on Primary screen and auto-launching `/customer-display` on Secondary HDMI monitor.

- [ ] **Step 1: Write failing test in `backend/tests/escPosGenerator.test.ts`**
Assert binary ESC/POS buffers contain initialization (`\x1b\x40`), cut commands (`\x1d\x56\x00`), and formatted text for KOT and Receipt.

- [ ] **Step 2: Implement `EscPosGenerator.ts`**
Generate clean 80mm thermal byte stream.

- [ ] **Step 3: Implement Electron `main.ts`**
Detect displays using `screen.getAllDisplays()`; create primary window for Cashier POS and secondary fullscreen window on HDMI monitor for `/customer-display`. Add IPC handler for silent USB printing.

- [ ] **Step 4: Run tests to verify they pass**
Run: `npm run test --workspace=backend`
Expected: PASS.

- [ ] **Step 5: Commit**
```bash
git add backend/src/services/EscPosGenerator.ts pos-frontend/electron
git commit -m "feat: implement esc/pos thermal printing and electron multi-display desktop wrapper"
```

---

### Task 11: End-to-End System Verification & Graphify Knowledge Graph Update

**Files:**
- Create: `backend/tests/e2e.flow.test.ts`
- Output: `graphify-out/graph.json`

**Interfaces:**
- Proves: Full business flow: Waiter punches order $\to$ KOT generated $\to$ Cashier tenders split payment $\to$ Stock deducted $\to$ Drawer reconciliation verified.

- [ ] **Step 1: Write E2E integration test in `backend/tests/e2e.flow.test.ts`**
Simulate complete order, payment, shift float, and inventory decrement.

- [ ] **Step 2: Run full monorepo test suite**
Run: `npm run test`
Expected: All tests PASS across all workspaces.

- [ ] **Step 3: Update Graphify AST Knowledge Graph**
Run: `python -m graphify . --code-only --no-viz`
Expected: Builds updated AST graph of the codebase in `graphify-out/graph.json`.

- [ ] **Step 4: Final Commit**
```bash
git add backend/tests/e2e.flow.test.ts graphify-out/
git commit -m "test: verify complete end-to-end flow and update graphify knowledge graph"
```

