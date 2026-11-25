# Inventory, Recipes, Packaging & Vendor Stock Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Connect Menu items to Inventory so every sale automatically deducts raw materials, packaging (cups, straws, spoons), and vendor-sourced ready items (water bottles, outsourced pastries) using `RecipeDeductionService`, with Admin UI for Recipe Linking, Inventory Types, Supplier Management, and audited Restocking (`StockLog`).

**Architecture:** The backend already has `Recipe`, `RecipeItem`, `Ingredient`, `Supplier`, and atomic deduction/restoration in `orderController.ts` via `RecipeDeductionService.calculateDeductions`, but `Recipe` and `Supplier` tables are empty (`0` rows) and lack Admin UI. We will add `IngredientType` (`RAW_MATERIAL`, `PACKAGING`, `READY_GOOD`), a `StockLog` audit table, optimized indexed queries, Recipe Management endpoints + UI inside `Menu Management`, and Inventory Type filters + Supplier Restocking (`kg`/`L` quick-multiply helper) inside `Inventory`.

**Tech Stack:** Prisma (PostgreSQL), Express + Zod (`@fizz-and-brew/shared`), React + TypeScript + TailwindCSS (`pos-frontend`), Vitest.

## Finalized Design Decisions (`/grill-me`)
1. **Peak Rush Safety**: Allow sales even if stock is `0` or goes negative (flagged under `Negative Rush` in Inventory) — never block the cashier during rush.
2. **Uniform Recipe Deduction**: If an ingredient or packaging item (cup, lid, straw, spoon) is in the variant's recipe, deduct it on every order regardless of Dine-In / Takeaway.
3. **Full Restock & Wastage Audit (`StockLog`)**: Every restock, manual adjustment, or wastage logs a `StockLog` row (`ingredientId`, `supplierId`, `userId`, `type`, `quantityDelta`, `unitCost`, `reason`, `createdAt`) inside the same `prisma.$transaction` that atomically updates `currentStock`.
4. **Units & Quick-Convert**: Store all stock in base units (`g`, `ml`, `pcs`) and provide a clean `kg → ×1000g` / `L → ×1000ml` quick-multiply helper in the UI.

## Global Constraints
- Atomic `prisma.$transaction` with `{ decrement }` / `{ increment }` for all stock changes (zero read-modify-write races).
- Explicit `select` projections and `@@index` on foreign keys / time-series columns (`StockLog(ingredientId, createdAt)`).
- Strict Zod validation in `shared/src/schemas.ts` on all inputs.
- Keep everything inside `Inventory` and `Menu Management` — no extra top-level sidebar tabs.

## Review Focus
- Selling an item with NO recipe succeeds cleanly (0 deductions).
- Selling a multi-item order with shared ingredients (e.g. 2 Lattes + 1 Cappuccino both using Milk + Beans + Cup) sums deductions accurately in one atomic transaction.
- Cancelling a `PAID` order restores raw materials, packaging, and ready goods (`increment`).
- Upserting a recipe replaces `RecipeItem` rows atomically and rejects/merges duplicate `ingredientId`s.
- Restocking via `adjustInventory` with a `Supplier` and `unitCost` atomically updates `currentStock`, updates `costPerBaseUnit` (if provided), and creates a `StockLog` entry.

---

### Task 1: Schema — `IngredientType`, `Supplier` Link & `StockLog` Audit Table

**Files:**
- Modify: `backend/prisma/schema.prisma`
- Modify: `shared/src/enums.ts`
- Modify: `shared/src/schemas.ts`

- [ ] **Step 1: Add `IngredientType` and `StockLogType` enums + `StockLog` model to `backend/prisma/schema.prisma`**
  - `IngredientType`: `RAW_MATERIAL`, `PACKAGING`, `READY_GOOD`.
  - Add `type IngredientType @default(RAW_MATERIAL)` and `supplierId String?` (`supplier Supplier? @relation(...)`) on `Ingredient` with `@@index([type])` and `@@index([supplierId])`.
  - Add `StockLog` model (`id`, `ingredientId`, `supplierId?`, `userId`, `type` [`RESTOCK`, `ADJUSTMENT`, `WASTAGE`], `quantityDelta Decimal`, `unitCost Decimal?`, `reason String?`, `createdAt`) with `@@index([ingredientId, createdAt])` and `@@index([supplierId])`.
- [ ] **Step 2: Push schema & regenerate Prisma client**
  - Run `npx prisma db push --schema=backend/prisma/schema.prisma` and `npx prisma generate --schema=backend/prisma/schema.prisma`.
- [ ] **Step 3: Sync enums & Zod schemas in `shared/src/enums.ts` and `shared/src/schemas.ts`**
  - Add `IngredientType`, `StockLogType`, update `CreateIngredientSchema` (with `type`, `supplierId?`), add `UpsertRecipeSchema`, `CreateSupplierSchema`, and `AdjustInventorySchema`.
  - Build `shared`: `npm run build --prefix shared`.

---

### Task 2: Backend — Recipe, Supplier & Audited Restock Endpoints

**Files:**
- Modify: `backend/src/controllers/adminController.ts`
- Modify: `backend/src/controllers/menuController.ts`
- Modify: `backend/src/routes/api.ts`
- Test: `backend/tests/recipeDeduction.test.ts` (New)

**Interfaces:**
- `GET /api/admin/recipes/:variantId` → `{ recipe: { id, productVariantId, items: [...] } | null }`
- `PUT /api/admin/recipes/:variantId` → `{ success: true, recipe }` (atomic `$transaction` replacing `RecipeItem[]`)
- `GET /api/admin/suppliers` & `POST /api/admin/suppliers` → manage vendor list
- `GET /api/admin/inventory/:ingredientId/logs` → recent 30 `StockLog` entries (`select` projection, indexed query)
- Update `adjustInventory` (`POST /api/admin/inventory/adjust`) to use `AdjustInventorySchema`, run inside `prisma.$transaction`, atomically increment/decrement `currentStock`, optionally update `costPerBaseUnit`, and insert a `StockLog` record.
- Update `getInventoryStatus` (`GET /api/inventory`) to include `type`, `supplierId`, `supplierName`, and `suppliers` list.

- [ ] **Step 1: Write unit tests in `backend/tests/recipeDeduction.test.ts`**
  - Cover Latte (beans + milk + cup + lid + spoon) + Water Bottle (1:1) + Pastry (1:1 + napkin), and duplicate-ingredient merging.
- [ ] **Step 2: Implement controller functions in `adminController.ts` & `menuController.ts`, wire routes in `api.ts`**
- [ ] **Step 3: Build `backend` & run `recipeDeduction.test.ts`**

---

### Task 3: Frontend — Inventory Types, Suppliers & Audited Restock (`kg`/`L` Helper)

**Files:**
- Modify: `pos-frontend/src/services/api.ts`
- Modify: `pos-frontend/src/components/admin/AddIngredientModal.tsx`
- Modify: `pos-frontend/src/components/admin/StockAdjustmentModal.tsx`
- Modify: `pos-frontend/src/components/admin/InventoryTab.tsx`
- Create: `pos-frontend/src/components/admin/SuppliersModal.tsx`

- [ ] **Step 1: Update `AddIngredientModal.tsx`** with `Type` (`Raw Material`, `Packaging`, `Vendor / Ready Item`) and optional `Supplier` dropdown.
- [ ] **Step 2: Update `StockAdjustmentModal.tsx`** with `Supplier` selector (for Restock), `Unit Cost` input, `kg → ×1000g` / `L → ×1000ml` quick-multiply toggle, and recent `StockLog` history list.
- [ ] **Step 3: Update `InventoryTab.tsx`** with type filter pills (`All`, `Raw Materials`, `Packaging`, `Ready / Vendor`) and a `Vendors` button opening `SuppliersModal.tsx`.
- [ ] **Step 4: Build `pos-frontend`**

---

### Task 4: Frontend — Recipe & Stock Linking UI in `Menu Management`

**Files:**
- Create: `pos-frontend/src/components/admin/RecipeModal.tsx`
- Modify: `pos-frontend/src/components/admin/MenuTab.tsx`

- [ ] **Step 1: Create `RecipeModal.tsx`**
  - **Quick Mode ("1:1 Ready / Vendor Item")**: Link 1 unit of a `READY_GOOD` (e.g., `1 pcs Water Bottle`) in 1 click.
  - **Full Recipe Mode**: Add multiple rows (`Ingredient` + `Quantity` + base unit), **"Copy Recipe From..."** dropdown, and live **Estimated Cost (COGS)** vs selling price.
- [ ] **Step 2: Add compact `Recipe` icon button next to each variant in `MenuTab.tsx`** (showing linked ingredient count badge).
- [ ] **Step 3: Build `pos-frontend` & run full test suite**.
