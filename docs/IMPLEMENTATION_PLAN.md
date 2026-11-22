# Fizz & Brew - Zero-Error Phased Implementation Plan

## 1. Implementation Philosophy & Sequence

> **Answering: "Pehle DB banana hai ya Front-end ya Backend?"**
>
> In financial POS and inventory systems with recipe deductions, **Database Schema & Domain Logic MUST come first.**
> If you start with Frontend, you build UI on assumptions that break when relational constraints (e.g. multi-unit conversions, modifier trees, shift reconciliation) are introduced.
>
- **The Zero-Error & Zero-Cost Architecture:**
  - **Database:** Neon Serverless PostgreSQL (Cloud Free Tier) via Prisma ORM.
  - **Counter:** Electron Desktop App on Windows PC (Silent USB printing + HDMI customer screen).
  - **Waiter Tablet:** Responsive Touch Web App (PWA).
  - **Website:** Customer-facing portal on Vercel Free Tier sharing backend types.
  - **Zero Sync Complexity:** All devices query the single live Neon Cloud DB.

- **The Zero-Error Sequence:**
  1. **Phase 1: DB Schema & Data Model (Prisma + Neon PostgreSQL)** — Rock-solid data foundation.
  2. **Phase 2: Domain Services & Unit Tests (TDD)** — Mathematical accuracy for recipes, cash, and discounts.
  3. **Phase 3: REST API & Security Middleware** — RBAC, Admin PIN authorization, input validation.
  4. **Phase 4: Frontend UI (React + Tailwind)** — Cashier POS, Waiter Tablet, Customer Display, Admin Panel.
  5. **Phase 5: Thermal Printing & Electron Desktop App** — 1-click silent USB printing & dual-display manager.
  6. **Phase 6: E2E Integration & Edge-Case Auditing** — Concurrency, split-tender, and shift variance.

---

## 2. Ticket-Sized Implementation Chunks (Step-by-Step)

### Phase 1: Database & Workspace Foundation
- **[TICKET-01] Workspace Monorepo Scaffolding:**
  - Setup Node.js + TypeScript project structure (`/backend`, `/frontend`, `/shared`).
  - Configure ESLint, Prettier, TypeScript `strict: true`.
- **[TICKET-02] PostgreSQL & Prisma Schema Initialization:**
  - Write complete `schema.prisma` with all models: User, Shift, CashMovement, Ingredient, Unit, Recipe, Product, Modifier, Order, OrderItem, Promotion, AuditLog.
  - Setup migration scripts and seed database with 4 initial roles, standard units (`ml`, `g`, `pcs`, `L`, `kg`), sample categories, and 2 sample recipes (e.g. Frappe, Iced Latte).
  - Test migration on PostgreSQL.

---

### Phase 2: Core Domain Logic & Calculations (TDD Unit Tests First)
- **[TICKET-03] Unit Conversion Engine (with Tests):**
  - Implement conversion helper: `convertQuantity(qty, fromUnit, toUnit, conversionFactor)`.
  - Unit tests: verify `1.5 L -> 1500 ml`, `250 g -> 0.25 kg`, multi-tier packaging.
- **[TICKET-04] Recipe Stock Deduction Engine (with Tests):**
  - Calculate exact ingredient deduction for an Order with items and active modifiers.
  - Test handling of fractional ingredients, duplicate items, and low-stock triggers.
- **[TICKET-05] Discount & Promotion Calculation Engine (with Tests):**
  - Pure calculation service for percentage discounts, coupon codes, and deal caps.
  - Unit tests: edge cases (discount exceeding total, minimum order constraints).
- **[TICKET-06] Shift Reconciliation & Cash Drawer Math (with Tests):**
  - Formula: `Expected = Float + CashSales + CashIn - CashOut`.
  - Calculate `Variance = Counted - Expected`. Flag `OVER`, `SHORT`, or `BALANCED`.

---

### Phase 3: Backend API & Security Layer
- **[TICKET-07] Auth & Admin PIN Verification Service:**
  - `POST /api/auth/login` (JWT token issuance).
  - `POST /api/auth/verify-pin` (Super Admin PIN verification for restricted actions).
  - Middleware: `requireRole(['SUPER_ADMIN', 'COUNTER', 'WAITER'])`.
- **[TICKET-08] Shift & Petty Cash API:**
  - `POST /api/shifts/open` (Start shift with opening float).
  - `POST /api/shifts/cash-movement` (Cash in / Cash out with reason & employee stamp).
  - `POST /api/shifts/close` (Enter counted cash, compute variance, close shift).
  - `GET /api/shifts/active` (Get current register status).
- **[TICKET-09] Inventory, Suppliers & Recipe Builder API:**
  - CRUD for Ingredients, Suppliers, Units.
  - `POST /api/purchases` (Receive inward stock from supplier in bulk units).
  - `POST /api/recipes` (Link ingredients to products).
  - `POST /api/wastage` (Log spoilage/wasted inventory).
- **[TICKET-10] Order Management & Lifecycle API:**
  - `POST /api/orders` (Create draft order).
  - `PUT /api/orders/:id/items` (Update draft order items).
  - `POST /api/orders/:id/punch` (Lock order as Punched, trigger KOT event).
  - `POST /api/orders/:id/pay` (Collect payment, trigger atomic recipe stock deduction).
  - `POST /api/orders/:id/cancel` (Cancel order, requires Admin PIN verification).

---

### Phase 4: Frontend Development (React + Tailwind CSS)
- **[TICKET-11] POS UI - Cashier Counter Screen: [COMPLETED]**
  - Category tabs, search bar, product tiles with images/icons.
  - Active Cart sidebar: item quantity stepper, modifier modal, discount drawer.
  - Quick Tender modal: Cash / Card, change calculator, auto-complete button.
- **[TICKET-12] Waiter Tablet Optimized Screen: [COMPLETED]**
  - Mobile/tablet touch-first interface for floor staff (`/waiter` and auto-routing for `WAITER` role).
  - Table selection (`T-01` to `T-08`, `Takeaway`) with active order indicator dots.
  - Touch cart with stepper, guest name, and 1-click **"Punch to Kitchen (KOT)"** triggering daily tokens.
  - Active floor orders drawer tracking all unbilled kitchen tickets.
- **[TICKET-13] Real-time Customer Facing Display (`/customer-display`): [COMPLETED]**
  - Secondary screen window synced via `BroadcastChannel`.
  - Clean animated layout: current bill items, live subtotal/discounts, total payable, thank you card.
- **[TICKET-14] Shift Management & Petty Cash Modal: [COMPLETED]**
  - Shift Open Float modal on first login.
  - Cash In / Cash Out popup: amount, category dropdown (Lunch, Supplies, etc.), notes.
  - End Shift Reconciliation screen with live variance feedback.
- **[TICKET-15] Super Admin Management Console: [COMPLETED]**
  - Live Analytics Overview: Gross Revenue, Today's Orders, Low Stock & Negative Stock Alerts, Active Open Tills.
  - Staff Roster & User Management: List employees, Add staff (Name, Username, Password, Role), Self-deactivation prevention, 1-click active/disabled toggle.
  - Live Inventory & Stock Adjustment: Monitor stock levels with Red Negative Stock (Peak Rush) badges and Amber Low Stock alerts, Inward Purchase Delivery entry, and Spoilage/Wastage logging with mandatory reason.
  - Menu & Item Availability: 1-Click instant toggle for Products and Variants (Out-of-Stock / Available) with optimistic updates.
  - Shift Accounting Audit: Complete historical shift ledger with opening float, cash sales, card sales, petty cash in/out, counted cash, and explicit Over/Short variance breakdown.
  - Brand Logo & Seamless POS integration: Integrated official circular logo and tagline, plus F10 quick-toggle between Counter POS and Admin Console.

---

### Phase 5: Thermal Printing, Electron Desktop & Hardware
- **[TICKET-16] ESC/POS Thermal Template Generator: [COMPLETED]**
  - Formatter for 80mm & 58mm Kitchen Order Token (KOT) & Customer Tax Invoice.
  - Multi-width alignment, official branding ("THE SPOT FOR CHILL"), split tender breakdown, ASCII fallback preview, and ESC/POS cut commands.
  - REST endpoints: `GET /api/orders/:id/escpos/kot` & `GET /api/orders/:id/escpos/receipt`.
- **[TICKET-17] Electron Desktop Wrapper for Counter Terminal: [COMPLETED]**
  - Window manager detecting secondary display via `screen.getAllDisplays()` and auto-launching `/customer-display` fullscreen on Display 2.
  - Native 1-click silent thermal printing via IPC `print-thermal-silent` with `get-printers` hardware discovery.
  - Frontend `printService.ts` with silent Electron bridge and fallback browser printing.

---

### Phase 6: End-to-End Verification & Zero-Error Validation
- **[TICKET-18] Full Integration Testing: [COMPLETED]**
  - End-to-end flow verified via `backend/tests/fullE2EFlow.test.ts`: Waiter table punch -> Barista KOT ticket -> Counter active order fetch -> Split-tender collection -> Atomic recipe inventory deduction -> Customer receipt generation -> Shift drawer balance audit.
  - 100% test pass rate (12 test suites, 62 tests passing).

