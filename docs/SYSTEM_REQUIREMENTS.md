# Fizz & Brew - Coffee Shop Management System
## Master Architecture & System Specification

**Project Name:** Fizz & Brew  
**System Purpose:** POS, Inventory Management, Recipe Consumption, Shift Tracking, Cash Drawer Petty Cash Accounting, and Real-time Customer Display.  
**Tech Stack:** TypeScript, Node.js (Express), PostgreSQL (Prisma ORM), React + Tailwind CSS, Electron (or Local Print Agent) for ESC/POS Thermal Printing.  
**Quality Bar:** Zero-Error Tolerance, Test-Driven Development (TDD), Strict Layered Architecture.

---

## 1. Core Personas & Role-Based Access Control (RBAC)

The system enforces 4 strict user roles:
1. **Super Admin:**
   - Full master permissions across the system.
   - Master Catalog, Recipe Builder, Staff & User Management (create staff, reset passwords, assign roles), Supplier Management.
   - Authorizes high-risk actions via Admin Password modal (e.g., voiding/canceling finalized orders, applying custom manual discounts).
   - Edits past records, audits logs, and views full financial/accounting reports.
2. **Counter (Cashier):**
   - Handles the POS Cash Counter and Cash Drawer.
   - Opens shift with Opening Float (e.g. 5,000 PKR).
   - Takes walk-in and table orders, takes payments (Cash / Card), and closes orders.
   - Logs Petty Cash / Cash Out (e.g. lunch, emergency milk purchase) with explicit reason.
   - Closes shift with Cash Count reconciliation (Over/Short calculation).
3. **Waiter:**
   - Carries a tablet inside and outside the shop (WiFi, cellular, or hotspot).
   - Selects Table / Dine-In / Takeaway and punches customer orders.
   - Can modify/delete draft order items *before* sending to counter.
   - Once punched, order is locked as "Pending Payment", and KOT slip auto-prints at the counter. Waiter does **not** finalize cash payments.
4. **Barista:**
   - **No mobile app, no screen, no hardware.**
   - Receives physical thermal KOT (Kitchen Order Token) slips printed automatically at the counter to prepare drinks.

---

## 2. Hardware, Deployment & Display Architecture

### 2.1 Deployment & Infrastructure Architecture (100% Free & Zero-Sync)
- **Database:** **Neon Serverless PostgreSQL (Cloud Free Tier)**
  - Single authoritative Source of Truth.
  - Zero offline-sync code, zero merge conflicts, zero database divergence bugs.
  - Generous free tier with automated backups and connection pooling.
- **Counter PC:** **Electron Desktop App (Windows)**
  - Packaged React POS desktop application.
  - Native 1-click silent USB thermal printing (ESC/POS) without browser dialogs.
  - Multi-display controller: auto-launches `/customer-display` on the secondary HDMI monitor.
- **Waiter Tablet:** Responsive Web App (PWA) accessed via tablet browser over shop Wi-Fi or 4G data.
- **Public Website:** Customer-facing website (Next.js/React) deployed on Vercel (Free Tier) connecting to the same centralized Neon DB.
- **Internet Outage Fallback:** If shop broadband Wi-Fi drops, Counter PC connects to a mobile 4G hotspot / backup dongle.
- **Primary Screen:** Cashier POS interface (Order building, quick categories, payment processing, shift drawer controls).
- **Secondary Display (Customer Facing):**
  - Connected via HDMI/DisplayPort as an extended desktop monitor.
  - Runs dedicated lightweight web view (`/customer-display`).
  - Synced in real-time via `BroadcastChannel` / Local WebSockets.
  - Displays: Live order cart items, prices, modifiers, discounts, and total payable amount. Zero operational clutter.
- **Thermal Printer & Cash Drawer:**
  - Standard thermal receipt printer (USB / Network ESC/POS).
  - Silent 1-click printing without Windows browser dialogs.
  - Prints 2 slip types:
    1. **KOT Slip (Kitchen/Barista):** Order/Table number, Timestamp, Waiter/Cashier name, Drink name + Modifiers/Custom notes.
    2. **Customer Receipt:** Shop header, Order number, Items, Modifiers, Subtotal, Discount, Grand Total, Payment Method, Cashier name, Footer note.
  - **Cash Drawer:** Manual key-operated cash drawer (no automated solenoid kick). Tracked logically via shift float and cash-out entries.

---

## 3. Modular System Architecture (Layered Design)

Each module is strictly decoupled:
```
[ Frontend: React + Tailwind + Vite ]
       │  (REST / WebSocket API)
[ API / Controller Layer ] (Request validation via Zod, HTTP status codes)
       │
[ Service Layer ] (Pure business logic: Recipes, Shifts, Discounts, Inventory Deductions)
       │
[ Repository / Data Layer ] (Prisma ORM models and clean database transactions)
       │
[ PostgreSQL Database ]
```

---

## 4. UI Design System & Ergonomics Directives

1. **Strict 3-Color Light Palette:**
   - Background: Warm Off-White / Light Cream (`#FAF7F2`).
   - Primary Text & Elements: Deep Charcoal / Black (`#111111`).
   - Secondary & Borders: Slate Grey (`#71717A` / `#E4E0D7`).
   - Strict ban on rainbow or multi-colored clutter. Clean, professional, high-contrast cafe aesthetic.
2. **Keyboard-First & Touchscreen Ready:**
   - 100% operable via `Enter`, Arrow keys, and function shortcuts. Zero mouse dependency.
   - Large touch targets for touchscreens (min 48px).
3. **Ultra-Minimal Copy:**
   - 1-2 words per button/label maximum (`Pay`, `Void`, `Add`, `Save`, `KOT`, `Cash`, `Card`).
   - No explanations, paragraphs, or long descriptive text anywhere in the app.
4. **English Only:**
   - Standard English throughout the entire application. Zero Urdu or Roman Urdu in the interface.
[ PostgreSQL Database ]
```

### Module Breakdown:
1. **Auth & Shift Management Module:**
   - JWT authentication + PIN authentication for in-session overrides.
   - Shift lifecycle: `ShiftStart` (opening float) -> `ShiftActive` -> `ShiftClose` (counted cash vs expected cash).
   - Full audit trail: Every order stamped with `cashier_id` / `waiter_id`, timestamp, and shift ID.
2. **Catalog, Recipes & Modifiers Module:**
   - Categories: Hot Coffee, Iced Coffee, Frappes, Fizz & Mocktail Sodas, Gelato & Ice Cream, Ice Cream Shakes, Falooda, Add-ons & Extras.
   - Products with Variants / Sizes (e.g. Regular vs Large, Single vs Double Scoop) each with distinct selling price and linked Recipe.
   - Ingredient Inventory with Base Units (ml, grams, pcs) vs Purchase Units (Liters, Kg, Cartons) with conversion multipliers.
   - Dynamic Recipe Builder (e.g. Regular Frappe = 35ml milk + 110g ice + 30g powder + 90ml ice cream; Large Frappe = 50ml milk + 150g ice + 45g powder + 120ml ice cream).
   - Modifiers & Add-ons (e.g. Extra Espresso Shot, Syrups, Oat Milk) with their own cost, selling price, and ingredient deductions.
3. **POS & Order Processing Module:**
   - Live Order Creation, Item Modifiers, Custom Notes.
   - Order Statuses: `DRAFT`, `PUNCHED_PENDING_PAYMENT`, `PAID_COMPLETED`, `CANCELLED_VOID`.
   - CRUD on active cart; Post-punch cancellation/modification requires Super Admin PIN with reason recorded in audit log.
   - Discount Engine: Percentage discounts, Fixed coupon codes, Combo/Student deals. Custom cashier discount requires Admin PIN.
4. **Inventory & Stock Control Module:**
   - Real-time recipe-based stock deduction triggered upon Order completion.
   - Supplier Purchases / Inward Stock Entry (Bulk units auto-converted to base units).
   - Stock Spoilage / Wastage Logging (e.g., milk expired, spilled shot) with staff stamp.
   - Low-stock threshold alerts.
5. **Petty Cash & POS Accounting Module (Scope 1):**
   - Shift Float Management.
   - Cash-In / Cash-Out drawer movements (Amount, Reason, Employee ID, Timestamp).
   - End-of-day / End-of-shift reconciliation:
     - `Expected Cash = Opening Float + Cash Sales + Cash In - Cash Out`.
     - `Variance = Actual Counted Cash - Expected Cash (Over / Short)`.
   - Cost of Goods Sold (COGS) calculation from recipe ingredient costs.
   - Profit & Loss estimate (Net Sales - COGS - Shift Expenses).
6. **Reports & Analytics Module:**
   - Sales by Cashier / Waiter per Shift.
   - Top-selling items and categories.
   - Daily, Weekly, and Monthly Revenue vs Material Cost.
   - Low-stock warnings and inventory depletion rates.

