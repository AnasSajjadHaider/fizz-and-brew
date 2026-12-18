# Graph Report - Fizz&Brew  (2026-12-18)

## Corpus Check
- 254 files · ~673,305 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 1617 nodes · 2714 edges · 134 communities (112 shown, 22 thin omitted)
- Extraction: 96% EXTRACTED · 4% INFERRED · 0% AMBIGUOUS · INFERRED: 105 edges (avg confidence: 0.79)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `91524a2f`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- MenuTab.tsx
- schemas.ts
- routes/api.ts
- websiteController.ts
- dependencies
- Login.tsx
- compilerOptions
- devDependencies
- devDependencies
- shared/package.json
- package.json
- 2. The 10 Industry Standards & Optimization Laws
- adminApi.ts
- shared/tsconfig.json
- beveragePlaceholders.ts
- compilerOptions
- types.ts
- ProductGrid.tsx
- VendorPaymentsTab.tsx
- index.js
- AdminDashboard.tsx
- seed.ts
- StaffTab.tsx
- Review Focus
- Tasks
- devDependencies
- Review Focus
- 2. Ticket-Sized Implementation Chunks (Step-by-Step)
- 1. Domain Entities & ER Overview
- Module 03: Inventory, Recipes, Unit Conversion & Suppliers
- receiptFormatter.ts
- backend/tsconfig.json
- 2. ESC/POS Thermal Printing Architecture
- 1. Core Reports Required by Client
- Module 08: UI Design System & Keyboard Navigation Architecture
- Fizz & Brew - Coffee Shop Management System
- Production Engineering Standards (Mandatory)
- neon-agent-setup.md
- Module 04: POS, Order Lifecycle & CRUD State Machine
- Module 02: Auth, RBAC & Shift Management
- Module 05: POS Accounting, Petty Cash & Shift Reconciliation (Scope 1)
- db_query_standards.md
- rules/graphify.md
- workflows/graphify.md
- Fizz & Brew - Agent Guidelines & Production Directives
- seedNewMenu.ts
- cleanMenu.ts
- setCoffeeImages.ts
- setFrappeImages.ts
- Review Focus
- Review Focus
- setGelatoImages.ts
- setIceCreamImages.ts
- setIcedCoffeeAndWaterBottle.ts
- setMocktailSodaImages.ts
- setShakeAndFaloodaImages.ts
- setSodaImages.ts
- Review Focus
- schemas.test.ts
- Token Number Consistency Fix Plan
- CashierPOS.tsx
- orderController.ts
- prisma.ts
- adminApi
- JSON Database Backup Restore Implementation Plan
- File Structure Overview
- enums.ts
- Review Focus
- scripts
- Review Focus
- HomeClient.tsx
- vendorController.ts
- 1. Core Accounting Rules for Cafes
- Review Focus
- vendorSchemas.test.ts
- backup.service.ts
- compilerOptions
- @types/express
- @types/jsonwebtoken
- layout.tsx
- WaiterTablet.tsx
- Review Focus
- Review Focus
- services/api.ts
- replace-menu-2026-12.ts
- Global Constraints
- EscPosGenerator
- build
- Fizz & Brew — Project Specs, Repository, Databases & Environments
- PosOrdersModal.tsx
- dependencies
- website/vercel.json
- Review Focus
- ModifiersManagerModal.tsx
- vercel.json
- Global Constraints
- Fizz & Brew POS — Release & Revision Runbook
- MenuClient.tsx
- Coffee Add-ons & Ice Cream Toppings Implementation Plan
- publicOrderController.ts
- Dynamic Add-ons & Toppings Management Plan
- taxController.ts
- lib/api.ts
- CartContext.tsx
- useShiftTimer.ts
- VendorAccountDrawer.tsx
- CashMovementModal.tsx
- no-infinite-polling-loops.md
- @prisma/client
- PurchaseInvoiceModal.tsx
- loyaltyController.ts
- Fizz & Brew — Remaining To-Dos
- pos-frontend/package.json
- rateLimit.ts
- main.cjs
- Review Focus
- files
- upload.ts
- formatPhoneHref
- postcss.config.mjs
- @types/cors
- next.config.ts
- tailwind.config.ts

## God Nodes (most connected - your core abstractions)
1. `prisma` - 40 edges
2. `adminApi` - 26 edges
3. `app` - 25 edges
4. `createPurchaseInvoice()` - 19 edges
5. `invalidateAnalyticsCache()` - 19 edges
6. `api` - 19 edges
7. `useCartUI()` - 19 edges
8. `handleControllerError()` - 17 edges
9. `EscPosGenerator` - 17 edges
10. `compilerOptions` - 16 edges

## Surprising Connections (you probably didn't know these)
- `PurchaseInvoiceModalProps` --references--> `VendorAccountItem`  [EXTRACTED]
  pos-frontend/src/components/admin/PurchaseInvoiceModal.tsx → pos-frontend/src/services/adminApi.ts
- `getAnalyticsSummary()` --calls--> `getCachedAnalytics()`  [EXTRACTED]
  backend/src/controllers/adminController.ts → backend/src/services/analyticsCache.ts
- `createOrder()` --calls--> `normalizePhone()`  [EXTRACTED]
  backend/src/controllers/orderController.ts → backend/src/controllers/loyaltyController.ts
- `createPublicOrder()` --calls--> `normalizePhone()`  [EXTRACTED]
  backend/src/controllers/publicOrderController.ts → backend/src/controllers/loyaltyController.ts
- `applyCustomerLoyaltyInTx()` --calls--> `getOrCreateLoyaltyConfig()`  [EXTRACTED]
  backend/src/controllers/orderController.ts → backend/src/controllers/loyaltyController.ts

## Import Cycles
- None detected.

## Communities (134 total, 22 thin omitted)

### Community 0 - "MenuTab.tsx"
Cohesion: 0.10
Nodes (19): AddCategoryModal(), AddCategoryModalProps, AddProductModal(), AddProductModalProps, VariantRow, EditProductImageModal(), EditProductImageModalProps, EditProductModal() (+11 more)

### Community 1 - "schemas.ts"
Cohesion: 0.03
Nodes (70): AddOrderItemsInput, AddOrderItemsSchema, AdjustInventoryInput, AdjustInventorySchema, CancelOrderInput, CancelOrderSchema, CashMovementInput, CloseShiftInput (+62 more)

### Community 2 - "routes/api.ts"
Cohesion: 0.08
Nodes (37): getIngredientLogs(), getSuppliers(), getVariantRecipe(), upsertVariantRecipe(), assignModifierGroupToCategories(), createCategory(), createModifier(), createModifierGroup() (+29 more)

### Community 3 - "websiteController.ts"
Cohesion: 0.16
Nodes (23): uploadProductImage(), createCarouselSlide(), deleteCarouselSlide(), getPublicConfig(), listCarouselSlides(), PauseWebsiteSchema, persistUploadedWebsiteImage(), removeCategoryBanner() (+15 more)

### Community 4 - "dependencies"
Cohesion: 0.11
Nodes (19): dependencies, bcryptjs, cors, dotenv, express, @fizz-and-brew/shared, jsonwebtoken, multer (+11 more)

### Community 5 - "Login.tsx"
Cohesion: 0.15
Nodes (9): Footer(), FooterProps, Login(), LoginProps, STAFF_ROLES, setAuthToken(), DisplayPayload, displaySync (+1 more)

### Community 6 - "compilerOptions"
Cohesion: 0.09
Nodes (21): compilerOptions, allowImportingTsExtensions, isolatedModules, jsx, lib, module, moduleResolution, noEmit (+13 more)

### Community 7 - "devDependencies"
Cohesion: 0.12
Nodes (17): devDependencies, prisma, supertest, tsx, @types/bcryptjs, @types/node, @types/supertest, typescript (+9 more)

### Community 8 - "devDependencies"
Cohesion: 0.10
Nodes (21): electron, electron-builder, devDependencies, autoprefixer, electron, electron-builder, postcss, tailwindcss (+13 more)

### Community 9 - "shared/package.json"
Cohesion: 0.12
Nodes (15): dependencies, zod, devDependencies, typescript, vitest, typescript, vitest, zod (+7 more)

### Community 10 - "package.json"
Cohesion: 0.10
Nodes (20): @neon/config, @neon/env, dependencies, @neon/config, @neon/env, description, devDependencies, typescript (+12 more)

### Community 11 - "2. The 10 Industry Standards & Optimization Laws"
Cohesion: 0.12
Nodes (16): 1. Executive Summary & Geographic Latency Reality, 2. The 10 Industry Standards & Optimization Laws, 3. Fizz & Brew Mandatory Pre-Query Verification Checklist, 4. Maintenance & Continuous Monitoring, Database Query Optimization & Performance Standards, Law 10: Atomic Single-Statement Stock Updates (`increment`/`decrement`), Law 1: Parallelize Independent Queries with `Promise.all()`, Law 2: Strict Projection (Banning `SELECT *` & Unbounded Relations) (+8 more)

### Community 12 - "adminApi.ts"
Cohesion: 0.11
Nodes (22): App(), ViewMode, ActiveShiftLiveCard(), OverviewTab(), OverviewTabProps, PERIOD_OPTIONS, useShiftTimer(), adminRequest() (+14 more)

### Community 13 - "shared/tsconfig.json"
Cohesion: 0.25
Nodes (7): compilerOptions, outDir, rootDir, extends, include, src/**/*, ../tsconfig.base.json

### Community 14 - "beveragePlaceholders.ts"
Cohesion: 0.15
Nodes (13): CategoryHeroCard(), CategoryHeroCardProps, ADDON_SVG, CategoryArt, FALOODA_SVG, FRAPPE_SVG, GELATO_SVG, getCategoryWatermarkKey() (+5 more)

### Community 15 - "compilerOptions"
Cohesion: 0.17
Nodes (11): compilerOptions, declaration, declarationMap, esModuleInterop, forceConsistentCasingInFileNames, module, moduleResolution, skipLibCheck (+3 more)

### Community 16 - "types.ts"
Cohesion: 0.11
Nodes (20): DiscountType, ShiftStatus, UserRole, VarianceStatus, CategoryDTO, CustomerLoyaltyDTO, IngredientDTO, LoyaltyConfigDTO (+12 more)

### Community 17 - "ProductGrid.tsx"
Cohesion: 0.33
Nodes (4): Category, Product, ProductGridProps, ProductVariant

### Community 18 - "VendorPaymentsTab.tsx"
Cohesion: 0.17
Nodes (19): VendorAccountDrawerProps, VendorFormModal(), VendorFormModalProps, makeKey(), toLocalDateTimeInput(), VendorPaymentModal(), VendorPaymentModalProps, fmtDateTime() (+11 more)

### Community 20 - "AdminDashboard.tsx"
Cohesion: 0.10
Nodes (19): BackupConfig, BackupLog, BackupSettingsPanel(), getAuthHeaders(), CouponsTab(), EMPTY_FORM, FormState, CustomersTab() (+11 more)

### Community 22 - "StaffTab.tsx"
Cohesion: 0.33
Nodes (7): AddStaffModal(), AddStaffModalProps, EditStaffModal(), EditStaffModalProps, StaffTab(), StaffTabProps, StaffUser

### Community 23 - "Review Focus"
Cohesion: 0.13
Nodes (14): Fizz & Brew - Core System Implementation Plan, Global Constraints, Review Focus, Task 10: ESC/POS Thermal Printing & Electron Desktop Wrapper, Task 11: End-to-End System Verification & Graphify Knowledge Graph Update, Task 1: Workspace Monorepo Scaffolding & Tooling, Task 2: Shared Types, Enums & Validation Schemas (`shared`), Task 3: PostgreSQL Database Schema & Prisma Setup (`backend`) (+6 more)

### Community 24 - "Tasks"
Cohesion: 0.15
Nodes (12): 1. Color System (Fizz & Brew Brand Alignment), 2. Geometry & Screen Layout (100vw x 100vh), Extracted Design Language Specification, Fizz & Brew POS Frontend Redesign Implementation Plan, Global Constraints, Review Focus, Task 1: Independent - Backend & Schema Image URL Support (Local Disk Storage), Task 2: Independent - Admin Menu Image Upload & Metadata Editor (+4 more)

### Community 25 - "devDependencies"
Cohesion: 0.06
Nodes (35): framer-motion, next, dependencies, @fizz-and-brew/shared, framer-motion, lucide-react, next, react (+27 more)

### Community 34 - "Review Focus"
Cohesion: 0.17
Nodes (11): Global Constraints, Review Focus, Super Admin Management Dashboard Implementation Plan, Task 1: Backend Admin API Endpoints & Validations, Task 2: Frontend Admin API Services & Types, Task 3: Admin Dashboard Navigation & Overview Tab, Task 4: Staff Management Tab & Modals, Task 5: Live Inventory & Stock Adjustment Tab (+3 more)

### Community 35 - "2. Ticket-Sized Implementation Chunks (Step-by-Step)"
Cohesion: 0.20
Nodes (9): 1. Implementation Philosophy & Sequence, 2. Ticket-Sized Implementation Chunks (Step-by-Step), Fizz & Brew - Zero-Error Phased Implementation Plan, Phase 1: Database & Workspace Foundation, Phase 2: Core Domain Logic & Calculations (TDD Unit Tests First), Phase 3: Backend API & Security Layer, Phase 4: Frontend Development (React + Tailwind CSS), Phase 5: Thermal Printing, Electron Desktop & Hardware (+1 more)

### Community 36 - "1. Domain Entities & ER Overview"
Cohesion: 0.20
Nodes (9): 0. Infrastructure & Zero-Sync Guarantee, 1. Domain Entities & ER Overview, A. Users & Staff Management, B. Shift & Register (Cash Drawer Management), C. Inventory, Ingredients & Unit Conversion, D. Menu, Variants, Recipes & Modifiers, E. Orders, Customers & Billing, F. Discounts & Deals (+1 more)

### Community 37 - "Module 03: Inventory, Recipes, Unit Conversion & Suppliers"
Cohesion: 0.22
Nodes (8): 1. Unit Conversion Engine, 2. Dynamic Recipe Engine, 3. Stock Consumption Trigger & Out-of-Stock Policy, 4. Manual Out-of-Stock Toggle & Low Stock Alert Engine, 5. Wastage & Spoilage Logging, A. 1-Click Manual Out-of-Stock Toggle (Client Requirement), B. Automated Low Stock Threshold Warnings, Module 03: Inventory, Recipes, Unit Conversion & Suppliers

### Community 38 - "receiptFormatter.ts"
Cohesion: 0.19
Nodes (18): ThermalSlipModal(), ThermalSlipModalProps, buildSlipHtml(), escapeHtml(), PaperWidth, printService, Window, formatDateSafe() (+10 more)

### Community 39 - "backend/tsconfig.json"
Cohesion: 0.25
Nodes (7): compilerOptions, outDir, rootDir, extends, include, src/**/*, ../tsconfig.base.json

### Community 40 - "2. ESC/POS Thermal Printing Architecture"
Cohesion: 0.25
Nodes (7): 1. Customer Facing Display Architecture, 2. ESC/POS Thermal Printing Architecture, A. Kitchen Order Token (KOT) - For Barista, B. Customer Receipt, Module 06: Hardware Integration (Thermal Printing & Customer Facing Display), Printing Implementation Strategy, Slip Templates (80mm / 58mm Thermal standard)

### Community 41 - "1. Core Reports Required by Client"
Cohesion: 0.25
Nodes (7): 1. Core Reports Required by Client, 2. Immutable Audit Trail, A. Staff Sales & Shift Performance, B. Product & Category Velocity (Top-Selling Items), C. Inventory Depletion & Low Stock Alerts, D. Financial P&L Estimate (Scope 1), Module 07: Reports, Analytics & Audit Trail

### Community 42 - "Module 08: UI Design System & Keyboard Navigation Architecture"
Cohesion: 0.25
Nodes (7): 1. Core Visual Directives, 2. Interaction & Keyboard-First Navigation (No Mouse Needed), 3. Fast "Enter-Enter" Checkout Flow, A. Color Palette (Strict 3-Color Constraint), B. Ultra-Minimal Text Rule, Keyboard Shortcuts Map:, Module 08: UI Design System & Keyboard Navigation Architecture

### Community 43 - "Fizz & Brew - Coffee Shop Management System"
Cohesion: 0.25
Nodes (7): 1. Core Personas & Role-Based Access Control (RBAC), 2.1 Deployment & Infrastructure Architecture (100% Free & Zero-Sync), 2. Hardware, Deployment & Display Architecture, 3. Modular System Architecture (Layered Design), 4. UI Design System & Ergonomics Directives, Fizz & Brew - Coffee Shop Management System, Master Architecture & System Specification

### Community 44 - "Production Engineering Standards (Mandatory)"
Cohesion: 0.29
Nodes (6): 1. Code Leanliness (Zero Unnecessary Code), 2. Concurrency & Race Condition Prevention, 3. Security & Validation, 4. Resilience & Crash Prevention, 5. Thermal Printing & Hardware Geometry, Production Engineering Standards (Mandatory)

### Community 45 - "neon-agent-setup.md"
Cohesion: 0.29
Nodes (6): Build on Neon, Install Neon skills and configure MCP, Install the Neon CLI, Resources, Setup complete, Sign in to Neon

### Community 46 - "Module 04: POS, Order Lifecycle & CRUD State Machine"
Cohesion: 0.33
Nodes (5): 1. Order State Machine, 2. Order Actions & Permissions Matrix, 3. Real-Time Customer Display Synchronization, 4. Customer Identification & Walk-in Handling (Both Name & Phone Optional), Module 04: POS, Order Lifecycle & CRUD State Machine

### Community 47 - "Module 02: Auth, RBAC & Shift Management"
Cohesion: 0.40
Nodes (4): 1. Authentication, Staff Management & Security, 2. Shift Management Workflow, 4. Multi-Shift Lifecycle & Daily Master Rollup, Module 02: Auth, RBAC & Shift Management

### Community 48 - "Module 05: POS Accounting, Petty Cash & Shift Reconciliation (Scope 1)"
Cohesion: 0.40
Nodes (4): 1. Cash Drawer Math & Formulae, 2. Cost of Goods Sold (COGS) Calculation, 3. Daily Shift Summary Slip (Z-Report Printout), Module 05: POS Accounting, Petty Cash & Shift Reconciliation (Scope 1)

### Community 53 - "Fizz & Brew - Agent Guidelines & Production Directives"
Cohesion: 0.50
Nodes (3): Core Mission, Fizz & Brew - Agent Guidelines & Production Directives, Non-Negotiable Directives

### Community 54 - "seedNewMenu.ts"
Cohesion: 0.29
Nodes (5): CategoryDef, MENU_DATA, prisma, ProductDef, VariantDef

### Community 58 - "Review Focus"
Cohesion: 0.22
Nodes (8): Global Constraints, Menu & Category Management Implementation Plan, Review Focus, Task 1: Shared Zod Validation Schemas, Task 2: Backend Menu & Category CRUD Endpoints, Task 3: Frontend Admin API Client, Task 4: UI Modals for Category & Product Management, Task 5: End-to-End System Verification

### Community 59 - "Review Focus"
Cohesion: 0.25
Nodes (7): Combined Receipt + KOT Print & Full Order Cancellation Plan, Global Constraints, Review Focus, Task 1: Combined Receipt + KOT One-Click Printing, Task 2: Backend `cancelOrder` Full Reversal (Stock, Loyalty, Shift Cash), Task 3: Admin `OrdersTab.tsx` Cancel Button & Modal, Task 4: Final Build & Knowledge Graph Sync

### Community 66 - "Review Focus"
Cohesion: 0.22
Nodes (8): Customer Loyalty Tracking Implementation Plan, Global Constraints, Review Focus, Task 1: Schema & Shared Types (`LoyaltyConfig` + `Customer.loyaltyPoints`), Task 2: Backend Loyalty Service, Controller & `collectPayment` Integration, Task 3: Admin Loyalty Management Inside `CouponsTab.tsx`, Task 4: POS Cart Phone Lookup & Congratulations Popup, Task 5: Final Build, Test Suite & Knowledge Graph Sync

### Community 67 - "schemas.test.ts"
Cohesion: 0.22
Nodes (9): OrderStatus, OrderType, PaymentMethod, CashMovementSchema, CloseShiftSchema, CreateOrderSchema, OpenShiftSchema, VerifyAdminPasswordSchema (+1 more)

### Community 68 - "Token Number Consistency Fix Plan"
Cohesion: 0.40
Nodes (4): Task 1: Expose `nextTokenNumber` from Shift API & Use It in `CashierPOS.tsx`, Task 2: Prevent Test Suites from Mutating Live `Shift.tokenCounter`, Task 3: Verification, Token Number Consistency Fix Plan

### Community 69 - "CashierPOS.tsx"
Cohesion: 0.11
Nodes (19): AdminPasswordModal(), AdminPasswordModalProps, CartItem, CartSidebarProps, CustomerModal(), CustomerModalProps, ActiveCouponOption, CartDiscountMode (+11 more)

### Community 70 - "orderController.ts"
Cohesion: 0.15
Nodes (23): addOrderItems(), applyCustomerLoyaltyInTx(), batchUpdateIngredientStocks(), bumpActiveOrdersVersion(), cancelOrder(), collectedOrderIds, collectPayment(), createOrder() (+15 more)

### Community 71 - "prisma.ts"
Cohesion: 0.08
Nodes (33): app, uploadsDir, getShiftHistory(), CreateStaffSchema, createStaffUser(), getStaffUsers(), login(), verifyAdminPassword() (+25 more)

### Community 72 - "adminApi"
Cohesion: 0.24
Nodes (9): BannerCategory, CarouselSlide, WebsiteCarouselsManager(), WebsiteCategoryBanners(), WebsiteCategoryGroup, WebsiteMenuManager(), WebsiteProductRow, WebsiteSubTab (+1 more)

### Community 73 - "JSON Database Backup Restore Implementation Plan"
Cohesion: 0.22
Nodes (8): File Structure, Global Constraints, JSON Database Backup Restore Implementation Plan, Review Focus, Self-Review Checklist (Completed), Task 1: Snapshot Schema Validation & Atomic Restore Service, Task 2: Restore API Controller & Route (`POST /api/admin/backup/restore`), Task 3: Frontend Restore UI in `BackupSettingsPanel.tsx`

### Community 74 - "File Structure Overview"
Cohesion: 0.15
Nodes (12): File Structure Overview, Global Constraints, Review Focus, Ticket 1: Database Schema, Optimized Composite Indexes & Shared Contracts, Ticket 2: Pure Domain Services — Unit Conversion, 1-Line Auto-Narration & Purchase Accounting (TDD), Ticket 3: Atomic Purchase Bill Engine (`POST / GET / Void`), Ticket 4: Vendor Payments (`Pay Vendor`) & Purchase Returns (`Debit Note`), Ticket 5: Unified Vendor Accounts Summary, CRUD, Opening Balance & Keyset-Paginated Date-Wise Ledger (+4 more)

### Community 75 - "enums.ts"
Cohesion: 0.22
Nodes (8): CashMovementType, IngredientType, OnlineFulfillmentType, PurchaseStatus, StockLogType, SupplierBalanceType, VendorLedgerType, VendorPaymentMethod

### Community 76 - "Review Focus"
Cohesion: 0.22
Nodes (8): Finalized Design Decisions (`/grill-me`), Global Constraints, Inventory, Recipes, Packaging & Vendor Stock Implementation Plan, Review Focus, Task 1: Schema — `IngredientType`, `Supplier` Link & `StockLog` Audit Table, Task 2: Backend — Recipe, Supplier & Audited Restock Endpoints, Task 3: Frontend — Inventory Types, Suppliers & Audited Restock (`kg`/`L` Helper), Task 4: Frontend — Recipe & Stock Linking UI in `Menu Management`

### Community 77 - "scripts"
Cohesion: 0.20
Nodes (9): name, scripts, build, dev, prisma:generate, prisma:migrate, prisma:seed, test (+1 more)

### Community 78 - "Review Focus"
Cohesion: 0.20
Nodes (9): Admin Portal Awwwards-Level Redesign Plan, Global Constraints, Review Focus, Task 1: Admin Shell & Global CSS Polish, Task 2: Overview & Orders Tabs, Task 3: Staff, Inventory, Vendors & Menu Tabs, Task 4: Shifts, Coupons & Customers Tabs, Task 5: All 12 Admin Modals (+1 more)

### Community 79 - "HomeClient.tsx"
Cohesion: 0.11
Nodes (24): DEFAULT_FAQS, FaqAccordion(), FaqItem, BRANCHES, BREW_PILLARS_LEFT, BREW_PILLARS_RIGHT, SPREAD_CARDS, STATEMENT_TOKENS (+16 more)

### Community 80 - "vendorController.ts"
Cohesion: 0.06
Nodes (64): adjustInventory(), AnalyticsPeriod, AnalyticsPeriodSchema, buildSalesTrendSeries(), createIngredient(), createSupplier(), deleteIngredient(), getAnalyticsSummary() (+56 more)

### Community 81 - "1. Core Accounting Rules for Cafes"
Cohesion: 0.25
Nodes (7): 1. Core Accounting Rules for Cafes, 2. Vendor Purchasing & Accounts Payable (AP) Ledger Rules, 3. Accounting Audit Checklist, A. Revenue, Discounts & Tax (Liability Separation), B. Shift & Cash Drawer Integrity, C. Inventory Valuation & COGS (Weighted Average Cost), Cafe & F&B Accountant & Financial Systems Auditor

### Community 82 - "Review Focus"
Cohesion: 0.25
Nodes (7): Global Constraints, Punched Order Edit (Pre-Payment) Implementation Plan, Review Focus, Task 1: Schema & Shared Validation (`isEdited` flags + `EditOrderItemsSchema`), Task 2: Backend `PUT /api/orders/:id/items` Endpoint & Diff Logic, Task 3: Thermal KOT & Receipt `[EDITED]` Tagging, Task 4: Frontend API, Edit Mode (Cashier & Waiter), and `EDITED` Badges (POS, Waiter & Admin)

### Community 83 - "vendorSchemas.test.ts"
Cohesion: 0.29
Nodes (6): CreatePurchaseInvoiceSchema, CreatePurchaseReturnSchema, CreateVendorPaymentSchema, UpdateSupplierSchema, VendorOpeningBalanceSchema, VoidPurchaseInvoiceSchema

### Community 84 - "backup.service.ts"
Cohesion: 0.08
Nodes (44): downloadBackup(), getBackupConfig(), getBackupHistory(), maskConfig(), restoreBackup(), restoreBackupBodySchema, triggerCronBackup(), triggerManualBackup() (+36 more)

### Community 85 - "compilerOptions"
Cohesion: 0.07
Nodes (26): esnext, next-env.d.ts, .next/types/**/*.ts, node_modules, **/*.ts, **/*.tsx, compilerOptions, allowJs (+18 more)

### Community 88 - "layout.tsx"
Cohesion: 0.16
Nodes (10): bayon, boldonse, cabinCondensed, metadata, montserrat, Footer(), FOOTER_LEFT_LINKS, DEFAULT_ITEMS (+2 more)

### Community 89 - "WaiterTablet.tsx"
Cohesion: 0.26
Nodes (10): Product, ProductCard(), ProductCardProps, ProductVariant, Category, DEFAULT_TABLES, readSessionJson(), WaiterTablet() (+2 more)

### Community 90 - "Review Focus"
Cohesion: 0.05
Nodes (32): Fizz & Brew, Language, Separate Next.js `website/` Workspace Calling Express `backend/`, Online Orders Land as `DRAFT` Pending Counter Approval, Fizz & Brew Customer Website & Online Ordering Implementation Plan, Global Constraints, Review Focus, Task 1: Shared Enums & Zod Schemas (`@fizz-and-brew/shared`) (+24 more)

### Community 91 - "Review Focus"
Cohesion: 0.17
Nodes (11): Admin Panel Mobile-First Redesign Implementation Plan, Design Direction Summary (`/frontend-design` + `/ui-ux-pro-max`), Global Constraints, Review Focus, Task 1: Shell & Navigation (`Navbar.tsx` & `AdminDashboard.tsx`), Task 2: `OverviewTab.tsx` Mobile Cards, Tax Form & Mobile-Fitted Chart, Task 3: `OrdersTab.tsx` Mobile Vertical Cards & Filter Ergonomics, Task 4: `InventoryTab.tsx` & `MenuTab.tsx` Mobile Layouts (+3 more)

### Community 92 - "services/api.ts"
Cohesion: 0.13
Nodes (17): AddIngredientModal(), AddIngredientModalProps, SupplierOption, UnitOption, formatStockWithUnit(), IngredientItem, InventoryTab(), OrderItemRecord (+9 more)

### Community 93 - "replace-menu-2026-12.ts"
Cohesion: 0.25
Nodes (6): CategorySeed, COFFEE_ADDONS, NEW_MENU, prisma, ProductSeed, VariantSeed

### Community 94 - "Global Constraints"
Cohesion: 0.25
Nodes (7): App Footer, Mobile Scroll Fix & Customers Table Implementation Plan, Global Constraints, Task 1: Create Reusable `Footer.tsx` Component, Task 2: Fix Mobile Bottom Scroll & Add Footer to `AdminDashboard.tsx`, Task 3: Add `Footer` Across All App Pages & Fix `h-[100dvh]`, Task 4: Restore `CustomersTab.tsx` Mobile View to Bordered Data Table, Task 5: Build Verification & Graphify Update

### Community 95 - "EscPosGenerator"
Cohesion: 0.31
Nodes (4): getOrderKOTPrint(), getOrderReceiptPrint(), EscPosGenerator, PaperWidth

### Community 96 - "build"
Cohesion: 0.15
Nodes (13): build, appId, compression, directories, extraResources, nsis, productName, win (+5 more)

### Community 97 - "Fizz & Brew — Project Specs, Repository, Databases & Environments"
Cohesion: 0.17
Nodes (11): 1. GitHub Repository & Branches, 2. Neon PostgreSQL Databases, 3. Vercel Deployments, 4. Technical Stack & Workspaces, 5. System Architecture & Core Specs, A. Dev Testing Neon DB (Currently configured in `.env`, `.env.local`, `backend/.env`), B. Client / Production Neon DB (Linked in `.neon`), Core Modules (+3 more)

### Community 98 - "PosOrdersModal.tsx"
Cohesion: 0.40
Nodes (5): formatDateTime(), POLITE_REJECT_REASONS, PosOrdersModal(), PosOrdersModalProps, PosOrdersTab

### Community 99 - "dependencies"
Cohesion: 0.18
Nodes (11): jspdf, dependencies, @fizz-and-brew/shared, jspdf, lucide-react, react, react-dom, @fizz-and-brew/shared (+3 more)

### Community 100 - "website/vercel.json"
Cohesion: 0.50
Nodes (3): buildCommand, framework, installCommand

### Community 101 - "Review Focus"
Cohesion: 0.25
Nodes (7): Database Backup & Google Drive Sync Implementation Plan, Global Constraints, Review Focus, Task 1: Prisma Schema & Migration for BackupConfig and BackupLog, Task 2: Backend Backup Service & Scheduler, Task 3: Backend Backup Controller & Routes, Task 4: Frontend Backup Settings Panel in AdminDashboard

### Community 102 - "ModifiersManagerModal.tsx"
Cohesion: 0.29
Nodes (7): authFetch(), CategoryOption, IngredientOption, ModifierGroup, ModifierItem, ModifiersManagerModal(), ModifiersManagerModalProps

### Community 103 - "vercel.json"
Cohesion: 0.25
Nodes (7): includeFiles, buildCommand, crons, functions, api/index.js, outputDirectory, rewrites

### Community 104 - "Global Constraints"
Cohesion: 0.29
Nodes (6): Global Constraints, Task 1: Database Schema, Migration SQL & Shared Types, Task 2: Backend Website CMS APIs & Public Endpoints, Task 3: Admin Panel Website Management Console, Task 4: Public Website Integration (`website/`), Website Management CMS Implementation Plan

### Community 105 - "Fizz & Brew POS — Release & Revision Runbook"
Cohesion: 0.33
Nodes (5): Architecture Overview, Fizz & Brew POS — Release & Revision Runbook, If `backend/prisma/schema.prisma` Changed (New Tables / Columns), Security Note Before Sharing `.exe` Externally, Standard Revision Build Steps (UI / Backend Logic Changes)

### Community 106 - "MenuClient.tsx"
Cohesion: 0.25
Nodes (14): TrackLookupPage(), CartDrawer(), MenuClient(), NAV_LINKS, Navbar(), ProductModal(), ProductModalProps, StickyMobileCartBar() (+6 more)

### Community 107 - "Coffee Add-ons & Ice Cream Toppings Implementation Plan"
Cohesion: 0.40
Nodes (4): Coffee Add-ons & Ice Cream Toppings Implementation Plan, Task 1: Backend Seed & Data Migration for Add-ons, Toppings & Inventory, Task 2: Verify Backend Order Modifier Stock Deduction, Task 3: Frontend In-Cart Modifier Selection (`CashierPOS.tsx` & `OrderReceiptPanel.tsx`)

### Community 108 - "publicOrderController.ts"
Cohesion: 0.18
Nodes (15): isOrderReady(), createPublicOrder(), getNextInvoiceNumber(), getPublicOrderStatus(), isUniqueViolationOn(), PUBLIC_ORDER_ITEMS_SELECT, PUBLIC_ORDER_SELECT, PublicOrderSelected (+7 more)

### Community 109 - "Dynamic Add-ons & Toppings Management Plan"
Cohesion: 0.50
Nodes (3): Dynamic Add-ons & Toppings Management Plan, Task 1: Backend Modifier Group & Modifier CRUD + Assignment APIs, Task 2: Frontend `ModifiersManagerModal` & `MenuTab.tsx` Integration

### Community 110 - "taxController.ts"
Cohesion: 0.35
Nodes (9): getOrderPrintPayload(), calculateTaxForOrder(), calculateTaxForPayment(), computeTaxableNetAmount(), getOrCreateTaxConfig(), getTaxConfig(), serializeTaxConfig(), TaxableLineItem (+1 more)

### Community 111 - "lib/api.ts"
Cohesion: 0.12
Nodes (25): CheckoutPage(), createIdempotencyKey(), HomePage(), revalidate, TrackOrderDetailPage(), HomeClient(), CartUIContext, CartUIContextValue (+17 more)

### Community 113 - "CartContext.tsx"
Cohesion: 0.17
Nodes (15): MenuClientProps, AddToCartInput, buildCartKey(), CartContext, CartContextValue, CartItem, CartProvider(), DEFAULT_GUEST_DETAILS (+7 more)

### Community 114 - "useShiftTimer.ts"
Cohesion: 0.31
Nodes (8): Navbar(), NavbarProps, roundCurrency(), ShiftModal(), ShiftModalProps, ShiftTimerDetails, useLiveClock(), useShiftTimerDetails()

### Community 115 - "VendorAccountDrawer.tsx"
Cohesion: 0.29
Nodes (10): fmtDateTime(), fmtMoney(), VendorAccountDrawer(), VendorLedgerEntryItem, VendorLedgerResponse, buildPurchaseBillPdfFilename(), downloadPurchaseBillPdf(), fmtDateTime() (+2 more)

### Community 116 - "CashMovementModal.tsx"
Cohesion: 0.40
Nodes (5): CashMovementItem, CashMovementModal(), CashMovementModalProps, PRESET_REASONS, roundCurrency()

### Community 119 - "PurchaseInvoiceModal.tsx"
Cohesion: 0.29
Nodes (9): IngredientOption, makeKey(), PurchaseInvoiceModal(), PurchaseInvoiceModalProps, PurchaseLineDraft, round2(), round4(), toLocalDateTimeInput() (+1 more)

### Community 120 - "loyaltyController.ts"
Cohesion: 0.43
Nodes (7): getCustomers(), getLoyaltyConfig(), getOrCreateLoyaltyConfig(), lookupCustomerByPhone(), normalizePhone(), updateLoyaltyConfig(), getOrders()

### Community 121 - "Fizz & Brew — Remaining To-Dos"
Cohesion: 0.40
Nodes (4): 1. Website Assets & Carousel UI, Completed, Fizz & Brew — Remaining To-Dos, Pending To-Dos

### Community 122 - "pos-frontend/package.json"
Cohesion: 0.18
Nodes (10): main, name, private, scripts, build, dev, electron:build, preview (+2 more)

### Community 123 - "rateLimit.ts"
Cohesion: 0.29
Nodes (5): authRateLimiter, publicOrderRateLimiter, publicTrackingRateLimiter, RateLimitEntry, RateLimitOptions

### Community 124 - "main.cjs"
Cohesion: 0.27
Nodes (8): { app, BrowserWindow, screen, ipcMain, dialog }, fs, getPgPaths(), path, sleep(), { spawn, execFileSync, spawnSync }, startLocalPostgresAndBackend(), writeCrashLog()

### Community 125 - "Review Focus"
Cohesion: 0.22
Nodes (8): Category-Level Tax ON/OFF Implementation Plan, Global Constraints, Review Focus, Task 1: Database Schema, PostgreSQL Migration SQL & Shared Schemas, Task 2: Pure Taxable-Net & Tax Calculation Helper + Unit Tests (TDD), Task 3: Backend Controllers & Thermal Receipt Support, Task 4: Admin Panel Category Tax ON/OFF Toggle, Task 5: POS Cart, Payment Modal, Customer Display & Public Website Cart

### Community 126 - "files"
Cohesion: 0.40
Nodes (4): { contextBridge, ipcRenderer }, files, dist/**/*, electron/**/*

### Community 127 - "upload.ts"
Cohesion: 0.50
Nodes (3): isServerless, uploadDir, uploadProductImageMiddleware

### Community 128 - "formatPhoneHref"
Cohesion: 0.67
Nodes (3): ContactPage(), BlockReveal(), formatPhoneHref()

## Knowledge Gaps
- **700 isolated node(s):** `{ app }`, `name`, `version`, `build`, `test` (+695 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **22 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `prisma` connect `prisma.ts` to `routes/api.ts`, `websiteController.ts`, `orderController.ts`, `publicOrderController.ts`, `taxController.ts`, `vendorController.ts`, `backup.service.ts`, `loyaltyController.ts`?**
  _High betweenness centrality (0.007) - this node is a cross-community bridge._
- **Why does `api` connect `services/api.ts` to `MenuTab.tsx`, `CashierPOS.tsx`, `ModifiersManagerModal.tsx`, `receiptFormatter.ts`, `adminApi`, `Login.tsx`, `VendorPaymentsTab.tsx`, `AdminDashboard.tsx`, `PurchaseInvoiceModal.tsx`, `WaiterTablet.tsx`?**
  _High betweenness centrality (0.006) - this node is a cross-community bridge._
- **Why does `EscPosGenerator` connect `EscPosGenerator` to `orderController.ts`, `prisma.ts`?**
  _High betweenness centrality (0.004) - this node is a cross-community bridge._
- **What connects `{ app }`, `name`, `version` to the rest of the system?**
  _700 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `MenuTab.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.09666666666666666 - nodes in this community are weakly interconnected._
- **Should `schemas.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.028169014084507043 - nodes in this community are weakly interconnected._
- **Should `routes/api.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.07682926829268293 - nodes in this community are weakly interconnected._