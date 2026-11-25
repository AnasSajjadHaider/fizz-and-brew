# Admin Portal Awwwards-Level Redesign Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Redesign the entire Admin Dashboard shell, 9 admin tabs, and 12 admin modals to an Awwwards-level *Editorial Espresso Utilitarian* UI using the exact existing Fizz & Brew color palette, while keeping zero extra buttons/features and compressing verbose text to ultra-short copy.

**Architecture:** Preserve all existing props, state, API calls, keyboard shortcuts, and event handlers. Upgrade visual craft via architectural surface hierarchy (`bg-cafe-surface`, `border-cafe-border`, `bg-cafe-bg/50`), `tabular-nums` alignment, refined spacing/padding, crisp micro-transitions, and ultra-concise copy across every screen and modal.

**Tech Stack:** React 18, TypeScript, Tailwind CSS 3.4, Lucide React.

## Global Constraints
- **Zero extra elements:** No new buttons, no new badges, no new columns, no new features, no extra words/characters.
- **Exact color theme:** Only use existing `cafe-*` palette (`#EAE1D5`, `#F5EFEB`, `#2B150C`, `#4A2A1A`, `#8C5835`/`#966A46`, `#C5A582`, `#D5C8B7`/`#DFD5C6`, `#FFFFFF`, `#7A6B63`) and existing semantic status colors.
- **Ultra-short copy:** Trim verbose sentences, helper paragraphs, and wordy labels to 1–4 words max.
- **Type-safe build:** `npm run build` (`tsc && vite build`) in `pos-frontend` must pass with 0 errors.

## Review Focus
- No broken props or missing handlers in `AdminDashboard` -> Tabs -> Modals.
- All keyboard shortcuts (`1-8`, `F10`, `Escape`) in `AdminDashboard.tsx` remain intact.
- All modal backdrop click / close / form submit flows remain identical.
- Responsive layouts (`sm:`, `md:`, `lg:`) remain clean without horizontal overflow.
- `tabular-nums` applied to all currency, counts, percentages, and timers.

---

### Task 1: Admin Shell & Global CSS Polish
**Files:**
- Modify: `pos-frontend/src/index.css`
- Modify: `pos-frontend/src/pages/AdminDashboard.tsx`

- [ ] **Step 1:** Add subtle `.tabular-nums` / modal entrance keyframe polish in `index.css` if needed, preserving all existing brand overrides.
- [ ] **Step 2:** Redesign `AdminDashboard.tsx`: refine sidebar proportions, active state indicator (crisp espresso pill with subtle left accent or elevated contrast), shorten tab labels (`Staff`, `Menu`, `Shifts`, `Coupons`), shorten search placeholder (`Search sections or shifts...`), tighten spacing and user footer card.

### Task 2: Overview & Orders Tabs
**Files:**
- Modify: `pos-frontend/src/components/admin/OverviewTab.tsx`
- Modify: `pos-frontend/src/components/admin/OrdersTab.tsx`

- [ ] **Step 1:** Read remaining lines of `OverviewTab.tsx` and `OrdersTab.tsx`.
- [ ] **Step 2:** Redesign `OverviewTab.tsx` — crisp KPI grid, refined `ActiveShiftLiveCard`, compact Tax Config bar, ultra-short labels.
- [ ] **Step 3:** Redesign `OrdersTab.tsx` — refined filter bar, crisp order table/cards, clean detail/void/refund views, ultra-short copy.

### Task 3: Staff, Inventory, Vendors & Menu Tabs
**Files:**
- Modify: `pos-frontend/src/components/admin/StaffTab.tsx`
- Modify: `pos-frontend/src/components/admin/InventoryTab.tsx`
- Modify: `pos-frontend/src/components/admin/VendorsTab.tsx`
- Modify: `pos-frontend/src/components/admin/MenuTab.tsx`

- [ ] **Step 1:** Read and redesign `StaffTab.tsx` and `InventoryTab.tsx` with clean table/card hierarchy, `tabular-nums`, and short copy.
- [ ] **Step 2:** Read and redesign `VendorsTab.tsx` and `MenuTab.tsx` with crisp product/vendor cards, clean action triggers, and short copy.

### Task 4: Shifts, Coupons & Customers Tabs
**Files:**
- Modify: `pos-frontend/src/components/admin/ShiftsTab.tsx`
- Modify: `pos-frontend/src/components/admin/CouponsTab.tsx`
- Modify: `pos-frontend/src/components/admin/CustomersTab.tsx`

- [ ] **Step 1:** Read and redesign `ShiftsTab.tsx`, `CouponsTab.tsx`, and `CustomersTab.tsx` with architectural spacing, crisp status pills, and ultra-short copy.

### Task 5: All 12 Admin Modals
**Files:**
- Modify: `pos-frontend/src/components/admin/ShiftDetailModal.tsx`
- Modify: `pos-frontend/src/components/admin/AddCategoryModal.tsx`
- Modify: `pos-frontend/src/components/admin/AddIngredientModal.tsx`
- Modify: `pos-frontend/src/components/admin/AddProductModal.tsx`
- Modify: `pos-frontend/src/components/admin/AddStaffModal.tsx`
- Modify: `pos-frontend/src/components/admin/EditProductImageModal.tsx`
- Modify: `pos-frontend/src/components/admin/EditProductModal.tsx`
- Modify: `pos-frontend/src/components/admin/EditStaffModal.tsx`
- Modify: `pos-frontend/src/components/admin/ManageTablesModal.tsx`
- Modify: `pos-frontend/src/components/admin/RecipeModal.tsx`
- Modify: `pos-frontend/src/components/admin/StockAdjustmentModal.tsx`
- Modify: `pos-frontend/src/components/admin/SuppliersModal.tsx`

- [ ] **Step 1:** Read and redesign modals in parallel batches (3–4 at a time), unifying modal shell (`rounded-2xl border border-cafe-border bg-cafe-surface shadow-2xl`, crisp header with subtle bottom hairline, compact form inputs, `tabular-nums`, and ultra-short labels/placeholders).

### Task 6: Verification
- [ ] **Step 1:** Run `npm run build` in `pos-frontend` to verify zero TypeScript or Vite build errors.
- [ ] **Step 2:** Update `graphify update .` per workspace rule.

