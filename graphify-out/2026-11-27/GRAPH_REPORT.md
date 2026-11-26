# Graph Report - Fizz&Brew  (2026-11-27)

## Corpus Check
- 165 files · ~210,010 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 1050 nodes · 1697 edges · 100 communities (81 shown, 19 thin omitted)
- Extraction: 96% EXTRACTED · 4% INFERRED · 0% AMBIGUOUS · INFERRED: 72 edges (avg confidence: 0.79)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `2c56a1a0`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- MenuTab.tsx
- schemas.ts
- routes/api.ts
- authController.ts
- dependencies
- displayChannel.ts
- compilerOptions
- devDependencies
- devDependencies
- shared/package.json
- package.json
- 2. The 10 Industry Standards & Optimization Laws
- PurchaseInvoiceModal.tsx
- shared/tsconfig.json
- beveragePlaceholders.ts
- compilerOptions
- types.ts
- ProductGrid.tsx
- VendorPaymentsTab.tsx
- main.cjs
- prisma.ts
- seed.ts
- adminApi.ts
- Review Focus
- Tasks
- preload.cjs
- Review Focus
- 2. Ticket-Sized Implementation Chunks (Step-by-Step)
- 1. Domain Entities & ER Overview
- Module 03: Inventory, Recipes, Unit Conversion & Suppliers
- adminApi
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
- OverviewTab.tsx
- CashMovementModal.tsx
- services/api.ts
- File Structure Overview
- WaiterTablet.tsx
- Review Focus
- scripts
- Review Focus
- EscPosGenerator
- vendorController.ts
- 1. Core Accounting Rules for Cafes
- enums.ts
- vendorSchemas.test.ts
- loyaltyController.ts
- @types/multer
- @types/express
- @types/jsonwebtoken
- receiptFormatter.ts
- promotionController.ts
- DiscountService.ts
- taxController.ts
- InventoryTab.tsx
- PosOrdersModal.tsx
- rateLimit.ts
- upload.ts
- vitest
- api
- VendorAccountDrawer.tsx
- OrderReceiptPanel.tsx

## God Nodes (most connected - your core abstractions)
1. `prisma` - 28 edges
2. `adminApi` - 23 edges
3. `createPurchaseInvoice()` - 19 edges
4. `app` - 17 edges
5. `handleControllerError()` - 16 edges
6. `compilerOptions` - 16 edges
7. `api` - 15 edges
8. `adjustInventory()` - 14 edges
9. `createPurchaseReturn()` - 14 edges
10. `EscPosGenerator` - 14 edges

## Surprising Connections (you probably didn't know these)
- `createOrder()` --calls--> `normalizePhone()`  [EXTRACTED]
  backend/src/controllers/orderController.ts → backend/src/controllers/loyaltyController.ts
- `getOrderPrintPayload()` --calls--> `getOrCreateLoyaltyConfig()`  [EXTRACTED]
  backend/src/controllers/orderController.ts → backend/src/controllers/loyaltyController.ts
- `settleOrderInTx()` --calls--> `getOrCreateLoyaltyConfig()`  [EXTRACTED]
  backend/src/controllers/orderController.ts → backend/src/controllers/loyaltyController.ts
- `settleOrderInTx()` --calls--> `getOrCreateTaxConfig()`  [EXTRACTED]
  backend/src/controllers/orderController.ts → backend/src/controllers/taxController.ts
- `OrderReceiptPanelProps` --references--> `CartItem`  [EXTRACTED]
  pos-frontend/src/components/pos/OrderReceiptPanel.tsx → pos-frontend/src/components/CartSidebar.tsx

## Import Cycles
- None detected.

## Communities (100 total, 19 thin omitted)

### Community 0 - "MenuTab.tsx"
Cohesion: 0.09
Nodes (23): AddCategoryModal(), AddCategoryModalProps, AddProductModal(), AddProductModalProps, VariantRow, EditProductImageModal(), EditProductImageModalProps, EditProductModal() (+15 more)

### Community 1 - "schemas.ts"
Cohesion: 0.04
Nodes (54): AddOrderItemsInput, AddOrderItemsSchema, AdjustInventoryInput, AdjustInventorySchema, CancelOrderInput, CancelOrderSchema, CashMovementInput, CloseShiftInput (+46 more)

### Community 2 - "routes/api.ts"
Cohesion: 0.16
Nodes (19): createCategory(), createProduct(), deleteCategory(), deleteProduct(), getInventoryStatus(), getMenu(), removeProductImage(), safeUnlink() (+11 more)

### Community 3 - "authController.ts"
Cohesion: 0.12
Nodes (24): getShiftHistory(), CreateStaffSchema, createStaffUser(), getStaffUsers(), login(), verifyAdminPassword(), closeShift(), formatActiveShift() (+16 more)

### Community 4 - "dependencies"
Cohesion: 0.11
Nodes (19): dependencies, bcryptjs, cors, dotenv, express, @fizz-and-brew/shared, jsonwebtoken, multer (+11 more)

### Community 5 - "displayChannel.ts"
Cohesion: 0.28
Nodes (3): DisplayPayload, displaySync, DisplaySyncService

### Community 6 - "compilerOptions"
Cohesion: 0.09
Nodes (21): compilerOptions, allowImportingTsExtensions, isolatedModules, jsx, lib, module, moduleResolution, noEmit (+13 more)

### Community 7 - "devDependencies"
Cohesion: 0.12
Nodes (17): devDependencies, prisma, supertest, tsx, @types/bcryptjs, @types/cors, @types/node, @types/supertest (+9 more)

### Community 8 - "devDependencies"
Cohesion: 0.05
Nodes (37): autoprefixer, jspdf, lucide-react, dependencies, @fizz-and-brew/shared, jspdf, lucide-react, react (+29 more)

### Community 9 - "shared/package.json"
Cohesion: 0.12
Nodes (15): dependencies, zod, devDependencies, typescript, vitest, typescript, vitest, zod (+7 more)

### Community 10 - "package.json"
Cohesion: 0.10
Nodes (19): @neon/config, @neon/env, dependencies, @neon/config, @neon/env, description, devDependencies, typescript (+11 more)

### Community 11 - "2. The 10 Industry Standards & Optimization Laws"
Cohesion: 0.12
Nodes (16): 1. Executive Summary & Geographic Latency Reality, 2. The 10 Industry Standards & Optimization Laws, 3. Fizz & Brew Mandatory Pre-Query Verification Checklist, 4. Maintenance & Continuous Monitoring, Database Query Optimization & Performance Standards, Law 10: Atomic Single-Statement Stock Updates (`increment`/`decrement`), Law 1: Parallelize Independent Queries with `Promise.all()`, Law 2: Strict Projection (Banning `SELECT *` & Unbounded Relations) (+8 more)

### Community 12 - "PurchaseInvoiceModal.tsx"
Cohesion: 0.39
Nodes (7): IngredientOption, makeKey(), PurchaseInvoiceModal(), PurchaseLineDraft, round2(), round4(), toLocalDateTimeInput()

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
Cohesion: 0.12
Nodes (19): DiscountType, ShiftStatus, UserRole, VarianceStatus, CategoryDTO, CustomerLoyaltyDTO, IngredientDTO, LoyaltyConfigDTO (+11 more)

### Community 17 - "ProductGrid.tsx"
Cohesion: 0.33
Nodes (4): Category, Product, ProductGridProps, ProductVariant

### Community 18 - "VendorPaymentsTab.tsx"
Cohesion: 0.15
Nodes (19): PurchaseInvoiceModalProps, VendorFormModal(), VendorFormModalProps, makeKey(), toLocalDateTimeInput(), VendorPaymentModal(), VendorPaymentModalProps, fmtDateTime() (+11 more)

### Community 20 - "prisma.ts"
Cohesion: 0.26
Nodes (3): app, uploadsDir, prisma

### Community 22 - "adminApi.ts"
Cohesion: 0.13
Nodes (17): CouponsTab(), EMPTY_FORM, FormState, CustomersTab(), ShiftDetailModal(), ShiftDetailModalProps, ShiftsTab(), StaffTab() (+9 more)

### Community 23 - "Review Focus"
Cohesion: 0.13
Nodes (14): Fizz & Brew - Core System Implementation Plan, Global Constraints, Review Focus, Task 10: ESC/POS Thermal Printing & Electron Desktop Wrapper, Task 11: End-to-End System Verification & Graphify Knowledge Graph Update, Task 1: Workspace Monorepo Scaffolding & Tooling, Task 2: Shared Types, Enums & Validation Schemas (`shared`), Task 3: PostgreSQL Database Schema & Prisma Setup (`backend`) (+6 more)

### Community 24 - "Tasks"
Cohesion: 0.15
Nodes (12): 1. Color System (Fizz & Brew Brand Alignment), 2. Geometry & Screen Layout (100vw x 100vh), Extracted Design Language Specification, Fizz & Brew POS Frontend Redesign Implementation Plan, Global Constraints, Review Focus, Task 1: Independent - Backend & Schema Image URL Support (Local Disk Storage), Task 2: Independent - Admin Menu Image Upload & Metadata Editor (+4 more)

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

### Community 38 - "adminApi"
Cohesion: 0.38
Nodes (7): AddStaffModal(), AddStaffModalProps, EditStaffModal(), EditStaffModalProps, StaffTabProps, adminApi, StaffUser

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
Cohesion: 0.15
Nodes (13): AdminPasswordModal(), AdminPasswordModalProps, CustomerModal(), CustomerModalProps, TenderModal(), TenderModalProps, KeyNavHandlers, useKeyboardNav() (+5 more)

### Community 70 - "orderController.ts"
Cohesion: 0.20
Nodes (15): addOrderItems(), bumpActiveOrdersVersion(), cancelOrder(), collectedOrderIds, collectPayment(), createOrder(), getActiveOrders(), getNextInvoiceNumber() (+7 more)

### Community 71 - "OverviewTab.tsx"
Cohesion: 0.19
Nodes (13): ActiveShiftLiveCard(), OverviewTab(), OverviewTabProps, Navbar(), NavbarProps, roundCurrency(), ShiftModal(), ShiftModalProps (+5 more)

### Community 72 - "CashMovementModal.tsx"
Cohesion: 0.40
Nodes (5): CashMovementItem, CashMovementModal(), CashMovementModalProps, PRESET_REASONS, roundCurrency()

### Community 73 - "services/api.ts"
Cohesion: 0.30
Nodes (9): App(), ViewMode, Login(), LoginProps, adminRequest(), getAuthToken(), removeAuthToken(), request() (+1 more)

### Community 74 - "File Structure Overview"
Cohesion: 0.15
Nodes (12): File Structure Overview, Global Constraints, Review Focus, Ticket 1: Database Schema, Optimized Composite Indexes & Shared Contracts, Ticket 2: Pure Domain Services — Unit Conversion, 1-Line Auto-Narration & Purchase Accounting (TDD), Ticket 3: Atomic Purchase Bill Engine (`POST / GET / Void`), Ticket 4: Vendor Payments (`Pay Vendor`) & Purchase Returns (`Debit Note`), Ticket 5: Unified Vendor Accounts Summary, CRUD, Opening Balance & Keyset-Paginated Date-Wise Ledger (+4 more)

### Community 75 - "WaiterTablet.tsx"
Cohesion: 0.23
Nodes (11): OrderReceiptPanel(), Product, ProductCard(), ProductCardProps, ProductVariant, Category, DEFAULT_TABLES, readSessionJson() (+3 more)

### Community 76 - "Review Focus"
Cohesion: 0.22
Nodes (8): Finalized Design Decisions (`/grill-me`), Global Constraints, Inventory, Recipes, Packaging & Vendor Stock Implementation Plan, Review Focus, Task 1: Schema — `IngredientType`, `Supplier` Link & `StockLog` Audit Table, Task 2: Backend — Recipe, Supplier & Audited Restock Endpoints, Task 3: Frontend — Inventory Types, Suppliers & Audited Restock (`kg`/`L` Helper), Task 4: Frontend — Recipe & Stock Linking UI in `Menu Management`

### Community 77 - "scripts"
Cohesion: 0.20
Nodes (9): name, scripts, build, dev, prisma:generate, prisma:migrate, prisma:seed, test (+1 more)

### Community 78 - "Review Focus"
Cohesion: 0.20
Nodes (9): Admin Portal Awwwards-Level Redesign Plan, Global Constraints, Review Focus, Task 1: Admin Shell & Global CSS Polish, Task 2: Overview & Orders Tabs, Task 3: Staff, Inventory, Vendors & Menu Tabs, Task 4: Shifts, Coupons & Customers Tabs, Task 5: All 12 Admin Modals (+1 more)

### Community 79 - "EscPosGenerator"
Cohesion: 0.30
Nodes (5): getOrderKOTPrint(), getOrderPrintPayload(), getOrderReceiptPrint(), EscPosGenerator, PaperWidth

### Community 80 - "vendorController.ts"
Cohesion: 0.06
Nodes (60): adjustInventory(), createIngredient(), createSupplier(), getAnalyticsSummary(), getIngredientLogs(), getSuppliers(), getVariantRecipe(), toggleUserStatus() (+52 more)

### Community 81 - "1. Core Accounting Rules for Cafes"
Cohesion: 0.25
Nodes (7): 1. Core Accounting Rules for Cafes, 2. Vendor Purchasing & Accounts Payable (AP) Ledger Rules, 3. Accounting Audit Checklist, A. Revenue, Discounts & Tax (Liability Separation), B. Shift & Cash Drawer Integrity, C. Inventory Valuation & COGS (Weighted Average Cost), Cafe & F&B Accountant & Financial Systems Auditor

### Community 82 - "enums.ts"
Cohesion: 0.25
Nodes (7): CashMovementType, IngredientType, PurchaseStatus, StockLogType, SupplierBalanceType, VendorLedgerType, VendorPaymentMethod

### Community 83 - "vendorSchemas.test.ts"
Cohesion: 0.29
Nodes (6): CreatePurchaseInvoiceSchema, CreatePurchaseReturnSchema, CreateVendorPaymentSchema, UpdateSupplierSchema, VendorOpeningBalanceSchema, VoidPurchaseInvoiceSchema

### Community 84 - "loyaltyController.ts"
Cohesion: 0.43
Nodes (7): getCustomers(), getLoyaltyConfig(), getOrCreateLoyaltyConfig(), lookupCustomerByPhone(), normalizePhone(), updateLoyaltyConfig(), getOrders()

### Community 88 - "receiptFormatter.ts"
Cohesion: 0.38
Nodes (9): formatDateSafe(), formatPrice(), formatPurchaseBillSlipText(), formatReceiptText(), padRow(), PaperWidth, PurchaseBillSlipInput, ReceiptFormatInput (+1 more)

### Community 89 - "promotionController.ts"
Cohesion: 0.53
Nodes (5): createPromotion(), deletePromotion(), getPromotions(), serializePromotion(), updatePromotion()

### Community 90 - "DiscountService.ts"
Cohesion: 0.47
Nodes (3): DiscountCalculationResult, DiscountService, PromotionRule

### Community 91 - "taxController.ts"
Cohesion: 0.70
Nodes (4): getOrCreateTaxConfig(), getTaxConfig(), serializeTaxConfig(), updateTaxConfig()

### Community 92 - "InventoryTab.tsx"
Cohesion: 0.18
Nodes (12): AddIngredientModal(), AddIngredientModalProps, SupplierOption, UnitOption, formatStockWithUnit(), IngredientItem, InventoryTab(), StockAdjustmentModal() (+4 more)

### Community 93 - "PosOrdersModal.tsx"
Cohesion: 0.43
Nodes (6): formatDateTime(), formatItemsLine(), getStatusBadge(), PosOrdersModal(), PosOrdersModalProps, PosOrdersTab

### Community 94 - "rateLimit.ts"
Cohesion: 0.40
Nodes (3): authRateLimiter, RateLimitEntry, RateLimitOptions

### Community 95 - "upload.ts"
Cohesion: 0.50
Nodes (3): storage, uploadDir, uploadProductImageMiddleware

### Community 97 - "api"
Cohesion: 0.20
Nodes (12): OrderItemRecord, OrderRecord, OrdersTab(), ThermalSlipModal(), ThermalSlipModalProps, api, buildSlipHtml(), escapeHtml() (+4 more)

### Community 98 - "VendorAccountDrawer.tsx"
Cohesion: 0.25
Nodes (12): fmtDateTime(), fmtMoney(), VendorAccountDrawer(), VendorAccountDrawerProps, PurchaseInvoiceRecord, VendorLedgerEntryItem, VendorLedgerResponse, buildPurchaseBillPdfFilename() (+4 more)

### Community 99 - "OrderReceiptPanel.tsx"
Cohesion: 0.32
Nodes (5): CartItem, CartSidebarProps, ActiveCouponOption, CartDiscountMode, OrderReceiptPanelProps

## Knowledge Gaps
- **448 isolated node(s):** `name`, `version`, `build`, `test`, `dev` (+443 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **19 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `api` connect `api` to `MenuTab.tsx`, `CashierPOS.tsx`, `services/api.ts`, `WaiterTablet.tsx`, `PurchaseInvoiceModal.tsx`, `VendorPaymentsTab.tsx`, `adminApi.ts`, `InventoryTab.tsx`?**
  _High betweenness centrality (0.010) - this node is a cross-community bridge._
- **Why does `prisma` connect `prisma.ts` to `routes/api.ts`, `authController.ts`, `orderController.ts`, `vendorController.ts`, `loyaltyController.ts`, `promotionController.ts`, `taxController.ts`?**
  _High betweenness centrality (0.004) - this node is a cross-community bridge._
- **Why does `adminApi` connect `adminApi` to `MenuTab.tsx`, `VendorAccountDrawer.tsx`, `OverviewTab.tsx`, `PurchaseInvoiceModal.tsx`, `VendorPaymentsTab.tsx`, `adminApi.ts`, `InventoryTab.tsx`?**
  _High betweenness centrality (0.003) - this node is a cross-community bridge._
- **What connects `name`, `version`, `build` to the rest of the system?**
  _448 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `MenuTab.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.08505747126436781 - nodes in this community are weakly interconnected._
- **Should `schemas.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.03636363636363636 - nodes in this community are weakly interconnected._
- **Should `authController.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.12477718360071301 - nodes in this community are weakly interconnected._