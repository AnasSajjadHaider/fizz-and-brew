# Menu & Category Management Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Enable cafe shop owners and Super Admins to create, edit, and safely manage categories, products, and size variants with real-time POS sync, atomic database transactions, and strict Zod validation.

**Architecture:** Extend backend `menuController` with Super Admin CRUD operations backed by atomic Prisma transactions and soft deletion (`isActive: false`) to protect historical order integrity. Expose frontend API services and sleek, touch-responsive admin modals (`AddCategoryModal`, `AddProductModal`, `EditProductModal`) inside `MenuTab.tsx` with instant SWR cache invalidation.

**Tech Stack:** Node.js, Express, TypeScript, Prisma ORM, PostgreSQL (Neon), Zod, React, Tailwind CSS, Vitest.

**Spec:** Direct user directive for production-grade, concurrency-safe, and query-optimized menu creation with soft-deletion and RBAC.

## Global Constraints
- **Zero Foreign Key Cascades on Past Orders:** Never hard-delete products or categories that may be linked to historical order lines; use atomic soft-delete (`isActive: false`).
- **Strict Role-Based Access Control:** All creation, update, and deletion endpoints require `SUPER_ADMIN` role authentication.
- **Input Sanitization:** All payloads must be strictly validated with Zod schemas in `@fizz-and-brew/shared`.
- **Atomic Operations:** Product creation with variants must execute within `prisma.$transaction`.
- **No GitHub Push:** Never push to GitHub without explicit user instruction.

## Review Focus
1. **Empty / Missing Variants:** Product creation must enforce at least one variant with a valid positive price.
2. **Duplicate Category Names:** Backend handles or gracefully prevents confusing duplicate category names.
3. **Negative / Zero Prices:** Price validation prevents non-positive numbers (`price <= 0`).
4. **Historical Order Preservation:** Deleting a product in the admin catalog must never fail or break completed past orders.
5. **Real-Time POS Cache Invalidation:** Creating a new product or category immediately updates POS menu state via SWR cache invalidation.

---

### Task 1: Shared Zod Validation Schemas

**Files:**
- Modify: `shared/src/schemas.ts`
- Modify: `shared/src/types.ts`
- Test: `backend/tests/menuManagement.test.ts`

**Interfaces:**
- Produces: `CreateCategorySchema`, `UpdateCategorySchema`, `VariantInputSchema`, `CreateProductSchema`, `UpdateProductSchema`

- [ ] **Step 1: Write test for Zod menu schemas validation**
Write unit test verifying schema acceptance of valid category and product payloads and rejection of negative prices, empty names, or empty variants.

- [ ] **Step 2: Run test to verify it fails**
Run: `npm test --workspace=backend -- tests/menuManagement.test.ts`
Expected: FAIL with schema not exported.

- [ ] **Step 3: Define Zod schemas in `shared/src/schemas.ts`**
Export `CreateCategorySchema`, `UpdateCategorySchema`, `VariantInputSchema`, `CreateProductSchema`, `UpdateProductSchema`.

- [ ] **Step 4: Run test to verify it passes**
Run: `npm test --workspace=backend -- tests/menuManagement.test.ts`
Expected: PASS.

---

### Task 2: Backend Menu & Category CRUD Endpoints

**Files:**
- Modify: `backend/src/controllers/menuController.ts`
- Modify: `backend/src/routes/api.ts`
- Test: `backend/tests/menuManagement.test.ts`

**Interfaces:**
- Consumes: `CreateCategorySchema`, `CreateProductSchema`, `UpdateProductSchema`, `prisma`
- Produces:
  - `POST /api/menu/categories`
  - `PUT /api/menu/categories/:id`
  - `DELETE /api/menu/categories/:id`
  - `POST /api/menu/products`
  - `PUT /api/menu/products/:id`
  - `DELETE /api/menu/products/:id`

- [ ] **Step 1: Write integration tests for Menu CRUD endpoints**
Add tests in `backend/tests/menuManagement.test.ts` covering:
- Admin creates category (e.g. "Mocktails").
- Admin creates product with 2 variants ("Mojito" -> Small: 350, Large: 500).
- Rejection if non-admin attempts creation (403).
- Soft delete category and product.

- [ ] **Step 2: Run tests to verify they fail**
Run: `npm test --workspace=backend -- tests/menuManagement.test.ts`
Expected: FAIL with 404 Route Not Found.

- [ ] **Step 3: Implement controller functions in `backend/src/controllers/menuController.ts`**
- `createCategory`: validates schema, creates Category with next `sortOrder`.
- `updateCategory`: updates category name and sortOrder.
- `deleteCategory`: soft-deletes category (`isActive: false`).
- `createProduct`: executes `prisma.$transaction` creating Product and its associated `ProductVariant` records.
- `updateProduct`: updates product details and updates/inserts variants in transaction.
- `deleteProduct`: soft-deletes product (`isActive: false`).

- [ ] **Step 4: Register routes in `backend/src/routes/api.ts`**
Mount routes under `requireAuth` and `requireRole([UserRole.SUPER_ADMIN])`.

- [ ] **Step 5: Run tests to verify all pass**
Run: `npm test --workspace=backend -- tests/menuManagement.test.ts`
Expected: PASS (all tests pass).

---

### Task 3: Frontend Admin API Client

**Files:**
- Modify: `pos-frontend/src/services/adminApi.ts`
- Modify: `pos-frontend/src/services/api.ts`

**Interfaces:**
- Produces:
  - `adminApi.createCategory(data)`
  - `adminApi.updateCategory(id, data)`
  - `adminApi.deleteCategory(id)`
  - `adminApi.createProduct(data)`
  - `adminApi.updateProduct(id, data)`
  - `adminApi.deleteProduct(id)`

- [ ] **Step 1: Add Category and Product API methods in `adminApi.ts`**
Implement typed API wrapper methods targeting the new backend routes with authorization header.

- [ ] **Step 2: Verify type check passes**
Run: `npm run build --workspace=pos-frontend`
Expected: Build passes with no TypeScript errors.

---

### Task 4: UI Modals for Category & Product Management

**Files:**
- Create: `pos-frontend/src/components/admin/AddCategoryModal.tsx`
- Create: `pos-frontend/src/components/admin/AddProductModal.tsx`
- Create: `pos-frontend/src/components/admin/EditProductModal.tsx`
- Modify: `pos-frontend/src/components/admin/MenuTab.tsx`

**Interfaces:**
- Consumes: `adminApi`, `MenuCategory`, `MenuProduct`
- Produces: Interactive creation and editing UI inside Admin Menu Tab.

- [ ] **Step 1: Create `AddCategoryModal.tsx`**
Clean modal with Category Name input, Sort Order, Cancel, and Create buttons with error handling.

- [ ] **Step 2: Create `AddProductModal.tsx`**
Modal containing:
- Category selector dropdown
- Product Name & Description inputs
- Is Kitchen Item toggle (for KOT routing)
- Dynamic Variants builder: Add Size/Variant (Name + Price in Rs.), with default row (e.g. "Standard" or "Regular").

- [ ] **Step 3: Create `EditProductModal.tsx`**
Allows updating product name, description, category, and variant prices, plus a "Delete Item" button (with confirmation) that soft-deletes the product.

- [ ] **Step 4: Integrate Modals and Action Buttons into `MenuTab.tsx`**
- Add `+ Add Category` and `+ Add Product` buttons at the top of `MenuTab.tsx`.
- Add an `Edit` (pencil icon) button on every product card.
- Refresh menu catalog and update `sessionStorage.setItem('fb_cache_menu')` on any add/edit/delete.

- [ ] **Step 5: Verify frontend build**
Run: `npm run build --workspace=pos-frontend`
Expected: Build succeeds with 0 errors.

---

### Task 5: End-to-End System Verification

**Files:**
- Test: `backend/tests/menuManagement.test.ts`
- Test: All backend tests (`npm test --workspace=backend`)

- [ ] **Step 1: Execute full test suite**
Run: `npm test --workspace=backend`
Expected: 13/13 test files passed, 100% green.

- [ ] **Step 2: Sync Knowledge Graph**
Run: `graphify update .`
Expected: AST re-extracted and graph updated.

- [ ] **Step 3: Verify POS live reflection**
Verify newly created items show up in POS ordering grid immediately.

