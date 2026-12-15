# Fizz & Brew — Project Specs, Repository, Databases & Environments

_Last verified: 2026-12-15_

---

## 1. GitHub Repository & Branches

- **Repository:** `https://github.com/AnasSajjadHaider/fizz-and-brew.git` (`AnasSajjadHaider/fizz-and-brew`)
- **Default Branch:** `main`
- **Active Branches (Local & `origin`):**
  - `main` — Production branch
  - `develop` — Integration / develop branch
  - `Fizz-brew-dev` — Active development branch

---

## 2. Neon PostgreSQL Databases

### A. Dev Testing Neon DB (Currently configured in `.env`, `.env.local`, `backend/.env`)
- **Project Name:** `fizzandbrew-dev`
- **Project ID:** `purple-resonance-01224329`
- **Region:** `aws-us-east-2`
- **Branch:** `production-dev` (`br-solitary-feather-bd3pood4`)
- **Database:** `neondb`
- **Pooled Host:** `ep-round-king-bdf8lr19-pooler.c-8.us-east-2.aws.neon.tech`
- **Direct (Unpooled) Host:** `ep-round-king-bdf8lr19.c-8.us-east-2.aws.neon.tech`
- **Retrieve via CLI:** `neon connection-string --project-id purple-resonance-01224329 --pooled`

### B. Client / Production Neon DB (Linked in `.neon`)
- **Project Name:** `Fizz & Brew`
- **Project ID:** `holy-pine-81065865`
- **Region:** `aws-us-east-2`
- **Branch:** `production` (`br-misty-hill-bdjnj7sm`)
- **Database:** `neondb`
- **Pooled Host:** `ep-cool-queen-bdvbhvmy-pooler.c-8.us-east-2.aws.neon.tech`
- **Retrieve via CLI:** `neon connection-string --project-id holy-pine-81065865 --pooled`

> **Note:** Never commit raw DB passwords to this file. Keep connection strings in `.env` / `.env.local` / `backend/.env` (gitignored) or Vercel Environment Variables.

---

## 3. Vercel Deployments

- **Client / Production Testing Vercel Link (GitHub `homepageUrl`):**
  - `https://instant-onyx-tsapy8z-anas-sajjad-haiders-projects.vercel.app`
- **Dev Testing Vercel Link:**
  - Not stored in the repository (`.vercel/project.json` has `{ "settings": {} }` and local `vercel` CLI is not authenticated). Check Vercel Dashboard or run `vercel login` then `vercel ls`.
- **Vercel Build Configs:**
  - Root POS + API (`vercel.json`): Builds `shared`, `backend` (`api/index.js`), and `pos-frontend` (`pos-frontend/dist`), with daily backup cron `/api/cron/backup` (`0 7 * * *`).
  - Public Website (`website/vercel.json`): Standalone Next.js build for `website`.

---

## 4. Technical Stack & Workspaces

Monorepo (`package.json` workspaces: `shared`, `backend`, `pos-frontend`, `website`):

| Workspace | Package Name | Stack |
|---|---|---|
| `shared` | `@fizz-and-brew/shared` | Shared TypeScript types, enums & Zod schemas |
| `backend` | `@fizz-and-brew/backend` | Node.js, Express 4.21, Prisma ORM 5.20, PostgreSQL (Neon), Zod 3.23, JWT + bcryptjs, Multer, Vitest + Supertest |
| `pos-frontend` | `@fizz-and-brew/pos-frontend` | React 18.3, TypeScript 5.5, Vite 5.4, Tailwind CSS 3.4, Lucide React, jsPDF, Electron 45.5 (Windows NSIS installer + silent ESC/POS printing + `/customer-display`) |
| `website` | `@fizz-and-brew/website` | Next.js 15.1.6, React 18.3, Tailwind CSS 3.4, Framer Motion 11.15 |

---

## 5. System Architecture & Core Specs

### User Roles (RBAC)
1. **SUPER_ADMIN** — Full system access, catalog/recipes, staff/PIN management, vendor/AP ledger, audit logs, financial reports, high-risk action authorization (voids, custom discounts, wastage).
2. **COUNTER** — Opens/closes register shifts, takes walk-in/table/online orders, processes Cash/Card payments, logs Petty Cash movements, reconciles shift cash count (Over/Short).
3. **WAITER** — Tablet PWA for table/dine-in/takeaway order punching; cannot finalize cash payments.
4. **BARISTA** — No app/screen; receives physical thermal KOT slips printed at the counter.

### Core Modules
1. **Auth & Shift Management** (`docs/modules/02_AUTH_AND_SHIFT_MANAGEMENT.md`) — JWT + Admin PIN verification, shift float & over/short reconciliation.
2. **Catalog, Recipes & Modifiers** — Categories, Products & Variants (sizes), Dynamic Recipe Builder (base units vs purchase units), Modifier Groups & Add-ons.
3. **POS & Order Lifecycle** (`docs/modules/04_POS_ORDER_LIFECYCLE_AND_CRUD.md`) — `DINE_IN`, `TAKEAWAY`, `ONLINE` (`Pickup` / `Delivery` with `DRAFT` Pending Approval -> `PUNCHED_PENDING_PAYMENT` -> `PAID_COMPLETED` / `CANCELLED_VOID`).
4. **Inventory, Recipes & Vendors** (`docs/modules/03_INVENTORY_RECIPES_AND_SUPPLIERS.md`) — Real-time recipe stock deduction on order completion, supplier purchases, vendor returns, AP ledger, wastage logging, low-stock alerts.
5. **Accounting, Petty Cash & COGS** (`docs/modules/05_ACCOUNTING_PETTY_CASH_AND_COGS.md`) — `Expected Cash = Opening Float + Cash Sales + Cash In - Cash Out`, COGS from recipe costs, P&L estimates.
6. **Customer Display & Thermal Printing** (`docs/modules/06_CUSTOMER_DISPLAY_AND_THERMAL_PRINTING.md`) — Dual-screen `/customer-display` synced via `BroadcastChannel`, 80mm (42-col) and 58mm (32-col) KOT & Customer Receipts.
7. **Reports, Audit & Backups** (`docs/modules/07_REPORTS_AND_AUDIT.md`) — Sales by staff/shift, top items, revenue vs COGS, `OrderAuditLog`, DB backup/restore & Vercel daily cron.
8. **Public Customer Website** (`docs/superpowers/specs/2026-12-04-fizz-and-brew-website-design.md`) — Live menu synced from Neon DB, cart & checkout (`Pickup` / `Delivery`), customer loyalty tracking by phone number.

### Database Schema (`backend/prisma/schema.prisma`)
- **33 Models:** `User`, `Shift`, `CashMovement`, `Unit`, `Ingredient`, `Supplier`, `StockLog`, `PurchaseInvoice`, `PurchaseInvoiceItem`, `VendorPayment`, `VendorReturn`, `VendorReturnItem`, `VendorLedgerEntry`, `Category`, `Product`, `ProductVariant`, `Recipe`, `RecipeItem`, `ModifierGroup`, `Modifier`, `ProductModifierGroup`, `Customer`, `LoyaltyConfig`, `TaxConfig`, `WebsiteConfig`, `Order`, `OrderItem`, `OrderItemModifier`, `SystemCounter`, `Promotion`, `OrderAuditLog`, `DiningTable`, `BackupConfig`, `BackupLog`.
- **13 Enums:** `UserRole`, `OrderStatus`, `OrderType`, `OnlineFulfillmentType`, `PaymentMethod`, `CashMovementType`, `ShiftStatus`, `DiscountType`, `IngredientType`, `StockLogType`, `VendorPaymentMethod`, `PurchaseStatus`, `VendorLedgerType`.

