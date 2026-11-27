# Coffee Add-ons & Ice Cream Toppings Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remove standalone Add-ons from the POS menu grid, attach Coffee Add-ons (Whipped Cream, Flavored Syrup, Extra Espresso Shot) and Ice Cream Extra Toppings (with Inventory ingredients & stock deduction) as `ModifierGroup`s, and allow toggling them directly inside the POS cart.

**Architecture:** Leverage the existing Prisma `ModifierGroup`, `Modifier`, `ProductModifierGroup`, and `OrderItemModifier` models. Seed/migrate the `Coffee Add-ons` and `Extra Toppings` modifier groups with linked `Ingredient` records for inventory deduction, hide/remove the `Add-ons` menu category, and add an inline modifier selector in `OrderReceiptPanel.tsx` (and `CashierPOS.tsx` / `WaiterTablet.tsx`) so cashiers/waiters can attach add-ons/toppings to cart items.

**Tech Stack:** Prisma, PostgreSQL, Express, TypeScript, React, Tailwind CSS.

---

### Task 1: Backend Seed & Data Migration for Add-ons, Toppings & Inventory

**Files:**
- Modify: `backend/prisma/seed.ts`
- Modify: `backend/src/controllers/menuController.ts` (if needed to filter out empty/inactive `Add-ons` category)

- [ ] **Step 1: Update `backend/prisma/seed.ts`**
  - Remove `{ name: 'Add-ons', sortOrder: 8 }` from the `categories` array.
  - Add inventory `Ingredient`s for Ice Cream Toppings (e.g., `RAW-CHOC-CHIPS` Chocolate Chips, `RAW-CARAMEL` Caramel Drizzle, `RAW-OREO-CRUMB` Oreo Crumbs, `RAW-SPRINKLES` Rainbow Sprinkles) and ensure Coffee Add-on ingredients exist (`RAW-WHIP-CREAM` Whipped Cream, `RAW-SYRUP` Flavored Syrup, `RAW-ESPRESSO` Espresso Coffee Beans).
  - Upsert `ModifierGroup` `"Coffee Add-ons"` (`isRequired: false`, `minSelection: 0`, `maxSelection: 5`) with modifiers:
    - `Extra Espresso Shot` (`extraPrice: 120`, linked to `Espresso Coffee Beans`, `ingredientQuantity: 9`)
    - `Whipped Cream` (`extraPrice: 80`, linked to `Whipped Cream`, `ingredientQuantity: 30`)
    - `Flavored Syrup` (`extraPrice: 90`, linked to `Flavored Syrup`, `ingredientQuantity: 20`)
  - Upsert `ModifierGroup` `"Extra Toppings"` (`isRequired: false`, `minSelection: 0`, `maxSelection: 5`) with modifiers:
    - `Chocolate Chips` (`extraPrice: 70`, linked to `Chocolate Chips`, `ingredientQuantity: 20`)
    - `Caramel Drizzle` (`extraPrice: 60`, linked to `Caramel Drizzle`, `ingredientQuantity: 20`)
    - `Oreo Crumbs` (`extraPrice: 80`, linked to `Oreo Crumbs`, `ingredientQuantity: 20`)
    - `Rainbow Sprinkles` (`extraPrice: 50`, linked to `Rainbow Sprinkles`, `ingredientQuantity: 15`)
  - Link `"Coffee Add-ons"` to all products in `Hot Coffee`, `Iced Coffee`, and `Frappes`.
  - Link `"Extra Toppings"` to all products in `Gelato & Ice Cream`.
  - Deactivate or delete any existing `Add-ons` category and its standalone products in the DB during seed.

- [ ] **Step 2: Run seed / verify DB**
  - Run `npx prisma db seed` (or `npx tsx prisma/seed.ts`) in `backend/` and verify it completes without errors.

---

### Task 2: Verify Backend Order Modifier Stock Deduction

**Files:**
- Check: `backend/src/controllers/orderController.ts`

- [ ] **Step 1: Inspect `orderController.ts` modifier stock deduction**
  - Confirm that when an order is created with `modifiers: [{ id }]`, `orderController.ts` deducts `modifier.ingredientQuantity * item.quantity` from `modifier.ingredientId` inside `prisma.$transaction`.
  - If missing, add atomic `{ decrement: ... }` for modifier ingredients.

---

### Task 3: Frontend In-Cart Modifier Selection (`CashierPOS.tsx` & `OrderReceiptPanel.tsx`)

**Files:**
- Modify: `pos-frontend/src/components/CartSidebar.tsx` (add `availableModifierGroups` or `onToggleModifier` support if needed)
- Modify: `pos-frontend/src/components/pos/OrderReceiptPanel.tsx`
- Modify: `pos-frontend/src/pages/CashierPOS.tsx`

- [ ] **Step 1: Update `CartItem` type & `CashierPOS.tsx`**
  - Store `modifierGroups` (or look up by `productVariantId` from `categories`) for each cart item.
  - Add `handleToggleCartModifier(cartIndex: number, modifier: { id: string; name: string; extraPrice: number })` in `CashierPOS.tsx`:
    - Toggles the modifier in `item.modifiers`.
    - Recalculates `item.subtotal = item.quantity * (baseUnitPrice + sum(modifiers.extraPrice))` (or `item.unitPrice` = base + modifiers, keeping `baseUnitPrice` or computing from `item.modifiers`).
    - Note: `orderController.ts` expects `unitPrice` or computes `subtotal` from `variant.price + sum(modifiers.extraPrice)`, so keeping `item.unitPrice` as `basePrice` and `subtotal = quantity * (basePrice + modifiersTotal)` (or `unitPrice = basePrice + modifiersTotal`) — let's match `orderController.ts`!

- [ ] **Step 2: Update `OrderReceiptPanel.tsx`**
  - For each cart item, if its product has `modifierGroups` (e.g., `Coffee Add-ons` or `Extra Toppings`), render a compact inline row of toggleable pill buttons (or a `+ Add-ons` / `+ Toppings` expandable chip bar) right below the item name in the cart!
  - Selected modifiers highlight in amber/emerald and show `+Rs. X`.

- [ ] **Step 3: Build & Typecheck**
  - Run `npm run build` in `pos-frontend/` and `backend/` to verify zero TypeScript or build errors.

