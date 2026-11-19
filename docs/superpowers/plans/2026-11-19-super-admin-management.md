# Super Admin Management Dashboard Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a complete, production-grade Super Admin Management Screen for Fizz & Brew POS, featuring Staff Management, Live Inventory & Stock Inward/Wastage Adjustments, Menu Item Availability Toggles, and Shift Accounting & Financial History Auditing.

**Architecture:** Extend backend Express REST endpoints with Prisma ORM querying Neon Serverless PostgreSQL with role-based JWT protection (`UserRole.SUPER_ADMIN`). Build modularized React frontend tabs (`StaffTab`, `InventoryTab`, `MenuTab`, `ShiftsTab`) inside `AdminDashboard.tsx`, wired into `App.tsx` and `Navbar.tsx` with role guards and full keyboard shortcuts.

**Tech Stack:** React 18, Vite, TypeScript, Tailwind CSS, Express, Prisma ORM, Neon PostgreSQL, Vitest.

**Spec:** `docs/modules/07_REPORTS_AND_AUDIT.md`, `docs/modules/03_INVENTORY_RECIPES_AND_SUPPLIERS.md`, `docs/modules/08_UI_DESIGN_AND_KEYBOARD_NAVIGATION.md`.

## Global Constraints

- **Theme Palette:** Strict 3-color light theme (`#FAF7F2` warm background, `#111111` primary text/action, `#71717A`/`#E4E0D7` border and secondary accents).
- **Copy & Language:** English ONLY in UI labels, placeholders, and buttons (zero Urdu/Roman Urdu).
- **Button Microcopy:** 1-2 words per button maximum (`Save`, `Add Staff`, `Adjust Stock`, `Toggle`, `Back to POS`).
- **Authorization:** Only authenticated users with `role: SUPER_ADMIN` can access admin APIs and the frontend dashboard.
- **Stock Integrity:** Base units are stored in atomic quantities (`ml`, `g`, `pcs`). Soft warnings on negative stock, never silently swallow errors.

## Review Focus

1. **Self-Deactivation Guard:** An admin attempting to deactivate their own account must be blocked with an HTTP 400 error to prevent locking all admins out.
2. **Duplicate Username Handling:** Creating a staff user with an existing username must return a 400 error and show an inline alert on the frontend without crashing.
3. **Negative Quantity Rejection in Adjustments:** Stock adjustments must reject non-positive amounts or missing reasons when logging spoilage/wastage.
4. **Role Boundary Enforcement:** Non-admin tokens (Cashier, Waiter) accessing admin endpoints must receive HTTP 403 Forbidden.
5. **Over/Short Variance Formatting:** Shifts with negative variance must display explicitly as "Short: Rs. X" in red, positive variance as "Over: Rs. X" in amber, and zero as "Balanced: Rs. 0".

---

### Task 1: Backend Admin API Endpoints & Validations

**Files:**
- Create: `backend/src/controllers/adminController.ts`
- Modify: `backend/src/routes/api.ts`
- Test: `backend/tests/adminApi.test.ts`

**Interfaces:**
- Consumes: `prisma` client, `requireAuth`, `requireRole([UserRole.SUPER_ADMIN])`
- Produces:
  - `GET /api/admin/shifts/history` -> `{ shifts: ShiftSummary[] }`
  - `POST /api/admin/inventory/adjust` -> `{ success: true, ingredient: Ingredient }`
  - `POST /api/admin/users/:id/toggle` -> `{ success: true, user: User }`
  - `GET /api/admin/analytics/summary` -> `{ totalRevenue, todayOrdersCount, lowStockCount, activeCashiersCount }`

- [ ] **Step 1: Write the failing integration test in `backend/tests/adminApi.test.ts`**

```typescript
import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';

describe('Admin Management API Integration Tests', () => {
  let adminToken: string;
  let cashierToken: string;
  let adminUserId: string;

  beforeAll(async () => {
    const adminRes = await request(app).post('/api/auth/login').send({
      username: 'admin',
      password: 'admin123',
    });
    adminToken = adminRes.body.token;
    adminUserId = adminRes.body.user.userId;

    const cashierRes = await request(app).post('/api/auth/login').send({
      username: 'cashier',
      password: 'admin123',
    });
    cashierToken = cashierRes.body.token;
  });

  it('blocks non-admin from fetching shift history (403)', async () => {
    const res = await request(app)
      .get('/api/admin/shifts/history')
      .set('Authorization', `Bearer ${cashierToken}`);
    expect(res.status).toBe(403);
  });

  it('allows admin to fetch shift history and analytics', async () => {
    const res = await request(app)
      .get('/api/admin/shifts/history')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.shifts)).toBe(true);

    const summaryRes = await request(app)
      .get('/api/admin/analytics/summary')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(summaryRes.status).toBe(200);
    expect(summaryRes.body).toHaveProperty('totalRevenue');
    expect(summaryRes.body).toHaveProperty('lowStockCount');
  });

  it('prevents an admin from deactivating their own account (Review Focus 1)', async () => {
    const res = await request(app)
      .post(`/api/admin/users/${adminUserId}/toggle`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/cannot deactivate your own account/i);
  });

  it('adjusts inventory stock with positive intake and logs wastage with reason (Review Focus 3)', async () => {
    const ingRes = await request(app)
      .get('/api/inventory')
      .set('Authorization', `Bearer ${adminToken}`);
    const firstIng = ingRes.body.ingredients[0];

    const adjustRes = await request(app)
      .post('/api/admin/inventory/adjust')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        ingredientId: firstIng.id,
        quantityChange: 500,
        type: 'PURCHASE_INTAKE',
        reason: 'Weekly milk delivery',
      });
    expect(adjustRes.status).toBe(200);
    expect(adjustRes.body.success).toBe(true);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node node_modules/vitest/vitest.mjs run backend/tests/adminApi.test.ts`
Expected: FAIL with 404 Route Not Found or connection errors.

- [ ] **Step 3: Implement controller and routes**

Implement `getShiftHistory`, `getAnalyticsSummary`, `adjustInventory`, and `toggleUserStatus` in `backend/src/controllers/adminController.ts`. Register routes under `/api/admin` with `requireAuth` and `requireRole([UserRole.SUPER_ADMIN])`.

- [ ] **Step 4: Run test to verify it passes**

Run: `node node_modules/vitest/vitest.mjs run backend/tests/adminApi.test.ts`
Expected: PASS with 4 tests passed.

- [ ] **Step 5: Commit**

```bash
git add backend/src/controllers/adminController.ts backend/src/routes/api.ts backend/tests/adminApi.test.ts
git commit -m "feat(backend): add super admin management and audit endpoints"
```

---

### Task 2: Frontend Admin API Services & Types

**Files:**
- Create: `pos-frontend/src/services/adminApi.ts`
- Modify: `pos-frontend/src/services/api.ts`

**Interfaces:**
- Consumes: Axios or Fetch with `auth_token` Bearer header
- Produces:
  - `adminApi.getStaffUsers(): Promise<User[]>`
  - `adminApi.createStaffUser(payload): Promise<User>`
  - `adminApi.toggleUserStatus(id, isActive): Promise<void>`
  - `adminApi.getShiftHistory(): Promise<ShiftRecord[]>`
  - `adminApi.adjustStock(payload): Promise<void>`
  - `adminApi.getAnalyticsSummary(): Promise<AnalyticsSummary>`
  - `adminApi.toggleProductAvailability(targetType, targetId, isAvailable): Promise<void>`

- [ ] **Step 1: Write type definitions and API client functions in `pos-frontend/src/services/adminApi.ts`**

Define interfaces: `StaffUser`, `ShiftHistoryItem`, `StockAdjustmentPayload`, `AnalyticsSummary`. Implement typed functions calling backend endpoints with auth header retrieved from `localStorage.getItem('auth_token')`.

- [ ] **Step 2: Verify TypeScript compiles without errors**

Run: `cd pos-frontend && node ../node_modules/typescript/bin/tsc --noEmit`
Expected: PASS (zero type errors).

- [ ] **Step 3: Commit**

```bash
git add pos-frontend/src/services/adminApi.ts
git commit -m "feat(frontend): add admin API services and TypeScript contracts"
```

---

### Task 3: Admin Dashboard Navigation & Overview Tab

**Files:**
- Create: `pos-frontend/src/pages/AdminDashboard.tsx`
- Create: `pos-frontend/src/components/admin/OverviewTab.tsx`
- Modify: `pos-frontend/src/components/Navbar.tsx`
- Modify: `pos-frontend/src/App.tsx`

**Interfaces:**
- Consumes: Current logged-in user role from `App.tsx` state
- Produces: Tab switcher (`Overview`, `Staff`, `Inventory`, `Menu`, `Shifts`), role guard redirecting non-admins, Navbar switch button (`[Admin Panel]` / `[POS Counter]`).

- [ ] **Step 1: Update `Navbar.tsx` to display Admin Switcher**

If `user.role === 'SUPER_ADMIN'`, render a prominent toggle button in Navbar:
- If currently on POS: Button shows `Admin Panel (F10)`.
- If currently on Admin: Button shows `POS Counter (F10)`.
Add keyboard listener for `F10` to toggle view mode between `POS` and `ADMIN`.

- [ ] **Step 2: Create `OverviewTab.tsx`**

Render summary statistic metric cards in `#FAF7F2` theme:
- **Total Revenue (Today)**: Format currency `Rs. XX,XXX`.
- **Today's Completed Orders**: Number count.
- **Low Stock Alerts**: Highlighted in amber if `> 0`, green if `0`.
- **Active Shifts Count**: Real-time counter of open tills.
Include a Quick Actions panel to jump directly to any tab.

- [ ] **Step 3: Create `AdminDashboard.tsx` with Role Guard**

In `AdminDashboard.tsx`:
- Check if logged-in user is `SUPER_ADMIN`. If not, render an "Access Denied" screen with a `Return to POS` button.
- Render horizontal Tab Navigation header: `[Overview]`, `[Staff Management]`, `[Live Inventory]`, `[Menu Availability]`, `[Shift History]`.
- Support hotkeys: `1` to `5` to switch tabs, `Esc` or `F10` to return to POS.

- [ ] **Step 4: Connect in `App.tsx`**

Add `currentView` state (`'POS' | 'ADMIN'`) to `App.tsx`. Conditionally render `CashierPOS` or `AdminDashboard`.

- [ ] **Step 5: Verify build**

Run: `cd pos-frontend && node ../node_modules/vite/bin/vite.js build`
Expected: PASS with clean bundle output.

- [ ] **Step 6: Commit**

```bash
git add pos-frontend/src/pages/AdminDashboard.tsx pos-frontend/src/components/admin/OverviewTab.tsx pos-frontend/src/components/Navbar.tsx pos-frontend/src/App.tsx
git commit -m "feat(frontend): create admin layout, navigation tabs, and overview metrics"
```

---

### Task 4: Staff Management Tab & Modals

**Files:**
- Create: `pos-frontend/src/components/admin/StaffTab.tsx`
- Create: `pos-frontend/src/components/admin/AddStaffModal.tsx`

**Interfaces:**
- Consumes: `adminApi.getStaffUsers`, `adminApi.createStaffUser`, `adminApi.toggleUserStatus`
- Produces: Staff data table, Role badges (`SUPER_ADMIN`, `COUNTER`, `WAITER`, `BARISTA`), Add Staff form with username validation, 1-click active/deactivate toggle.

- [ ] **Step 1: Implement `StaffTab.tsx`**

- Table displaying: Name, Username, Role badge, Created Date, Status (`Active` / `Inactive`), Action buttons (`Deactivate`/`Activate`).
- Filter bar to search staff by name or role.
- Keyboard accessible: `A` opens Add Staff modal.
- Edge case: Disable deactivate button on the currently logged-in admin user to satisfy Review Focus 1.

- [ ] **Step 2: Implement `AddStaffModal.tsx`**

- Fields: Full Name, Username, Password, Role selector (`COUNTER`, `WAITER`, `SUPER_ADMIN`).
- Client-side validation: All fields required, password min length 4.
- Handles backend duplicate username error (Review Focus 2) with clean alert message.
- Keyboard support: `Enter` to submit, `Esc` to close.

- [ ] **Step 3: Verify build**

Run: `cd pos-frontend && node ../node_modules/vite/bin/vite.js build`
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add pos-frontend/src/components/admin/StaffTab.tsx pos-frontend/src/components/admin/AddStaffModal.tsx
git commit -m "feat(frontend): implement staff user management tab and add user modal"
```

---

### Task 5: Live Inventory & Stock Adjustment Tab

**Files:**
- Create: `pos-frontend/src/components/admin/InventoryTab.tsx`
- Create: `pos-frontend/src/components/admin/StockAdjustmentModal.tsx`

**Interfaces:**
- Consumes: `adminApi.getInventoryStatus`, `adminApi.adjustStock`
- Produces: Real-time stock monitor with red negative stock alerts, amber low stock alerts, stock inward purchase entry, spoilage/wastage logging.

- [ ] **Step 1: Implement `InventoryTab.tsx`**

- Data table: Ingredient Name, SKU, Current Stock + Unit (e.g. `12,500 ml`), Low Stock Threshold, Status badge:
  - Red badge: `NEGATIVE STOCK` if `currentStock < 0`.
  - Amber badge: `LOW STOCK` if `0 <= currentStock <= lowStockThreshold`.
  - Green badge: `NORMAL` if `currentStock > lowStockThreshold`.
- Search & Filter bar: "All Items", "Low Stock Only", "Negative Stock Only".
- Action button per row: `Adjust Stock`.

- [ ] **Step 2: Implement `StockAdjustmentModal.tsx`**

- Selector: Adjustment Type (`PURCHASE_INTAKE` vs `WASTAGE_SPOILAGE`).
- Quantity input with unit indicator (e.g., `+1000 ml` or `-250 ml`).
- Reason text field (Mandatory for Spoilage/Wastage: "Curdled milk", "Machine calibration").
- Prevents submission if quantity is `<= 0` or if wastage reason is empty (Review Focus 3).
- Keyboard: `Enter` saves, `Esc` closes.

- [ ] **Step 3: Verify build**

Run: `cd pos-frontend && node ../node_modules/vite/bin/vite.js build`
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add pos-frontend/src/components/admin/InventoryTab.tsx pos-frontend/src/components/admin/StockAdjustmentModal.tsx
git commit -m "feat(frontend): implement inventory monitor and stock adjustment modal"
```

---

### Task 6: Menu Item Availability Controls Tab

**Files:**
- Create: `pos-frontend/src/components/admin/MenuTab.tsx`

**Interfaces:**
- Consumes: `getMenu()`, `adminApi.toggleProductAvailability()`
- Produces: Visual category and product catalog with instant 1-click `Available / Out of Stock` toggles.

- [ ] **Step 1: Implement `MenuTab.tsx`**

- Displays category tabs (`Hot Coffee`, `Iced Coffee`, `Frappes`, `Fizz & Mocktail Sodas`, `Gelato`, etc.).
- Grid of products and variants with current price and availability status.
- 1-Click Toggle Switch per product and per variant.
- Optimistic UI updates with rollback on network failure.
- Search input to quickly find any product by name.

- [ ] **Step 2: Verify build**

Run: `cd pos-frontend && node ../node_modules/vite/bin/vite.js build`
Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add pos-frontend/src/components/admin/MenuTab.tsx
git commit -m "feat(frontend): implement menu and 1-click item availability controls"
```

---

### Task 7: Shift Accounting History & Financial Variance Audit Tab

**Files:**
- Create: `pos-frontend/src/components/admin/ShiftsTab.tsx`
- Create: `pos-frontend/src/components/admin/ShiftDetailModal.tsx`

**Interfaces:**
- Consumes: `adminApi.getShiftHistory()`
- Produces: Detailed shift audit table with opening float, total sales, petty cash in/out, counted cash, over/short variance, and shift closure notes.

- [ ] **Step 1: Implement `ShiftsTab.tsx`**

- Table displaying: Shift ID, Cashier Name, Start Time, End Time, Opening Float, Cash Sales, Cash In, Cash Out, Expected Cash, Counted Cash, Variance, Status badge.
- Variance formatting (Review Focus 5):
  - If `variance < 0`: Red badge `Short: -Rs. X`.
  - If `variance > 0`: Amber badge `Over: +Rs. X`.
  - If `variance === 0`: Green badge `Balanced: Rs. 0`.
- Click on any row to open `ShiftDetailModal` showing full breakdown of petty cash transactions and timestamped notes.

- [ ] **Step 2: Verify build**

Run: `cd pos-frontend && node ../node_modules/vite/bin/vite.js build`
Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add pos-frontend/src/components/admin/ShiftsTab.tsx pos-frontend/src/components/admin/ShiftDetailModal.tsx
git commit -m "feat(frontend): implement shift accounting audit and variance history"
```

---

### Task 8: Full System End-to-End Verification & Documentation

**Files:**
- Modify: `docs/IMPLEMENTATION_PLAN.md`
- Run: Vitest backend tests, Vite frontend build, and Graphify AST update.

- [ ] **Step 1: Run all backend tests**

Run: `node node_modules/vitest/vitest.mjs run`
Expected: All test suites PASS (48+ passing tests).

- [ ] **Step 2: Run frontend production build**

Run: `cd pos-frontend && node ../node_modules/vite/bin/vite.js build`
Expected: PASS with 0 errors.

- [ ] **Step 3: Update Graphify AST Knowledge Graph**

Run: `python -m graphify . --code-only --no-viz`
Expected: Graph updated with all new admin components and routes.

- [ ] **Step 4: Update `docs/IMPLEMENTATION_PLAN.md`**

Mark Task 15 as completed.

- [ ] **Step 5: Commit**

```bash
git add docs/IMPLEMENTATION_PLAN.md graphify-out/
git commit -m "docs: record super admin dashboard completion and graph update"
```

