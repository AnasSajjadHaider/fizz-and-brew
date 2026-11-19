# Module 01: Database Schema & Relational Models (Neon Cloud PostgreSQL + Prisma)

## 0. Infrastructure & Zero-Sync Guarantee
- **Database Engine:** Neon Serverless PostgreSQL (Cloud Free Tier).
- **ORM:** Prisma ORM with connection pooling (`pgbouncer` enabled / direct connection for migrations).
- **Single Source of Truth:** Direct live queries from all clients (Counter Electron App, Waiter Tablet Web App, Customer Website). Zero complex offline-to-online sync or merge conflicts.

## 1. Domain Entities & ER Overview

### A. Users & Staff Management
- `User`: id, name, username (unique), password_hash (bcrypt), role (`SUPER_ADMIN`, `COUNTER`, `WAITER`, `BARISTA`), is_active (boolean), created_at, updated_at.
- **Admin Password Override:** Whenever an override is required (e.g., voiding an order, custom discount), the system prompts for the Super Admin's password directly, verified via bcrypt hash.
- **User Management Portal:** Dedicated screen inside Super Admin portal to create, edit, change passwords, and deactivate staff members.

### B. Shift & Register (Cash Drawer Management)
- `Shift`: id, user_id (Cashier who owns the shift), start_time, end_time, opening_float (starting cash in drawer), closing_counted_cash, closing_expected_cash, variance (over/short), notes, status (`OPEN`, `CLOSED`).
- `CashMovement` (Petty cash / drawer in-out): id, shift_id, user_id (who took or put money), type (`CASH_IN`, `CASH_OUT`), amount, reason (e.g. "Lunch for staff", "Emergency milk 2L"), timestamp.

### C. Inventory, Ingredients & Unit Conversion
- `Unit`: id, name (e.g. "milliliter", "gram", "piece"), symbol ("ml", "g", "pcs"), base_unit_id (nullable, self-referential for conversions), conversion_factor (e.g. 1 Liter -> base unit ml with factor 1000).
- `Ingredient`: id, name, sku/code, base_unit_id, current_stock (in base unit, e.g. grams/ml), low_stock_threshold, cost_per_base_unit, is_active.
- `Supplier`: id, name, phone, email, address, is_active.
- `PurchaseOrder` & `PurchaseOrderItem`: Records bulk raw material procurement from suppliers, unit purchased, unit cost, and converts into base unit stock addition.
- `StockWastage`: id, ingredient_id, quantity (in base unit), reason (spilled, expired, spoiled), reported_by_user_id, timestamp.

### D. Menu, Variants, Recipes & Modifiers
- `Category`: id, name, sort_order, is_active (e.g. "Hot Coffee", "Iced Coffee", "Frappes", "Fizz & Mocktail Sodas", "Gelato & Ice Cream", "Shakes", "Falooda", "Add-ons").
- `Product`: id, category_id, name, description, is_kitchen_item (true for bar/brew items that generate KOT), is_available (manual 1-click toggle for out-of-stock), is_active.
- `ProductVariant`: id, product_id, name (e.g. "Regular", "Large", "Single Scoop", "Double Scoop"), sku/code, price, cost_price, is_default, is_available (variant-level out-of-stock toggle), is_active.
- `Recipe`: id, product_variant_id (each size variant has its exact recipe), yield_quantity.
- `RecipeItem`: id, recipe_id, ingredient_id, quantity_required (in base unit, e.g. 35ml milk for Regular, 50ml milk for Large).
- `ModifierGroup`: id, name (e.g. "Milk Choice", "Extra Shots", "Syrups & Drizzle"), is_required, min_selection, max_selection.
- `Modifier`: id, modifier_group_id, name, extra_price, ingredient_id (optional), ingredient_quantity (e.g. extra 30ml almond milk or 18g espresso beans).
- `ProductModifierGroup`: Link between Products and Modifier Groups.

### E. Orders, Customers & Billing
- `Customer`: id, name (optional), phone (optional, unique), total_visits, created_at.
- `Order`: id (UUID/cuid), invoice_number (permanent unique sequential, e.g., INV-2026-0001), daily_token_number (human-readable integer, resets to 1 each day, e.g., 42), order_type (`DINE_IN`, `TAKEAWAY`, `ONLINE`), table_number, shift_id, customer_id (optional), customer_name (optional snapshot), customer_phone (optional snapshot), created_by_user_id (waiter, cashier, or system/online), cashier_id (who received payment), status (`DRAFT`, `PUNCHED`, `PAID`, `CANCELLED`), subtotal, discount_amount, discount_type, grand_total, payment_method (`CASH`, `CARD`, `DIGITAL`, `SPLIT`), amount_paid_cash, amount_paid_card, amount_paid_digital, cash_tendered, change_due, kot_printed_at, paid_at, created_at, updated_at.
- `OrderItem`: id, order_id, product_id, quantity, unit_price, subtotal_price, notes.
- `OrderItemModifier`: id, order_item_id, modifier_id, extra_price.
- `OrderAuditLog`: id, order_id, action (`CREATED`, `ITEM_ADDED`, `ITEM_REMOVED`, `DISCOUNT_APPLIED`, `CANCELLED`, `REFUNDED`), performed_by_user_id, admin_pin_verified_by_id, reason, previous_state_json, new_state_json, timestamp.

### F. Discounts & Deals
- `Promotion`: id, name, code (optional, e.g., "STUDENT10"), type (`PERCENTAGE`, `FIXED_AMOUNT`, `COMBO_DEAL`), value, min_order_amount, is_active, requires_admin_approval.

