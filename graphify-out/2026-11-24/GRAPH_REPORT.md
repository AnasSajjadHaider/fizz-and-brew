# Graph Report - Fizz&Brew  (2026-11-24)

## Corpus Check
- 116 files · ~188,890 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 695 nodes · 917 edges · 60 communities (49 shown, 11 thin omitted)
- Extraction: 96% EXTRACTED · 4% INFERRED · 0% AMBIGUOUS · INFERRED: 33 edges (avg confidence: 0.79)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `870f3652`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- adminApi.ts
- schemas.ts
- orderController.ts
- routes/api.ts
- dependencies
- displayChannel.ts
- compilerOptions
- devDependencies
- devDependencies
- shared/package.json
- package.json
- 2. The 10 Industry Standards & Optimization Laws
- services/api.ts
- shared/tsconfig.json
- beveragePlaceholders.ts
- compilerOptions
- DiscountService.ts
- ProductGrid.tsx
- UnitConversionService
- main.cjs
- OrderReceiptPanel.tsx
- seed.ts
- CashierPOS.tsx
- Review Focus
- Tasks
- preload.cjs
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
- 01-core-shift-state-machine.md
- 02-login-logout-safeguards.md
- 03-shift-timer-telemetry-ui.md
- 04-integration-tests-verification.md
- Review Focus
- ProductCard.tsx

## God Nodes (most connected - your core abstractions)
1. `compilerOptions` - 16 edges
2. `prisma` - 13 edges
3. `EscPosGenerator` - 12 edges
4. `adminApi` - 12 edges
5. `Review Focus` - 12 edges
6. `compilerOptions` - 11 edges
7. `2. The 10 Industry Standards & Optimization Laws` - 11 edges
8. `api` - 9 edges
9. `Review Focus` - 9 edges
10. `app` - 8 edges

## Surprising Connections (you probably didn't know these)
- `WaiterTablet()` --calls--> `formatKotText()`  [EXTRACTED]
  pos-frontend/src/pages/WaiterTablet.tsx → pos-frontend/src/services/receiptFormatter.ts
- `AddStaffModalProps` --references--> `StaffUser`  [EXTRACTED]
  pos-frontend/src/components/admin/AddStaffModal.tsx → pos-frontend/src/services/adminApi.ts
- `EditStaffModalProps` --references--> `StaffUser`  [EXTRACTED]
  pos-frontend/src/components/admin/EditStaffModal.tsx → pos-frontend/src/services/adminApi.ts
- `OrderReceiptPanel()` --calls--> `getProductImage()`  [EXTRACTED]
  pos-frontend/src/components/pos/OrderReceiptPanel.tsx → pos-frontend/src/services/beveragePlaceholders.ts
- `CashierPOS()` --calls--> `useKeyboardNav()`  [EXTRACTED]
  pos-frontend/src/pages/CashierPOS.tsx → pos-frontend/src/hooks/useKeyboardNav.ts

## Import Cycles
- None detected.

## Communities (60 total, 11 thin omitted)

### Community 0 - "adminApi.ts"
Cohesion: 0.06
Nodes (42): AddCategoryModal(), AddCategoryModalProps, AddProductModalProps, VariantRow, AddStaffModal(), AddStaffModalProps, EditProductImageModal(), EditProductImageModalProps (+34 more)

### Community 1 - "schemas.ts"
Cohesion: 0.06
Nodes (50): CashMovementType, DiscountType, OrderStatus, OrderType, PaymentMethod, ShiftStatus, UserRole, VarianceStatus (+42 more)

### Community 2 - "orderController.ts"
Cohesion: 0.14
Nodes (14): cancelOrder(), collectPayment(), createOrder(), getActiveOrders(), getOrderKOTPrint(), getOrderPrintPayload(), getOrderReceiptPrint(), punchOrder() (+6 more)

### Community 3 - "routes/api.ts"
Cohesion: 0.05
Nodes (51): app, __dirname, __filename, adjustInventory(), getAnalyticsSummary(), getShiftHistory(), invalidateAnalyticsCache(), toggleUserStatus() (+43 more)

### Community 4 - "dependencies"
Cohesion: 0.06
Nodes (30): dependencies, bcryptjs, cors, dotenv, express, @fizz-and-brew/shared, jsonwebtoken, multer (+22 more)

### Community 5 - "displayChannel.ts"
Cohesion: 0.28
Nodes (3): DisplayPayload, displaySync, DisplaySyncService

### Community 6 - "compilerOptions"
Cohesion: 0.09
Nodes (21): compilerOptions, allowImportingTsExtensions, isolatedModules, jsx, lib, module, moduleResolution, noEmit (+13 more)

### Community 7 - "devDependencies"
Cohesion: 0.09
Nodes (23): devDependencies, prisma, supertest, tsx, @types/bcryptjs, @types/cors, @types/express, @types/jsonwebtoken (+15 more)

### Community 8 - "devDependencies"
Cohesion: 0.06
Nodes (35): autoprefixer, lucide-react, dependencies, @fizz-and-brew/shared, lucide-react, react, react-dom, devDependencies (+27 more)

### Community 9 - "shared/package.json"
Cohesion: 0.12
Nodes (15): dependencies, zod, devDependencies, typescript, vitest, typescript, vitest, zod (+7 more)

### Community 10 - "package.json"
Cohesion: 0.10
Nodes (19): @neon/config, @neon/env, dependencies, @neon/config, @neon/env, description, devDependencies, typescript (+11 more)

### Community 11 - "2. The 10 Industry Standards & Optimization Laws"
Cohesion: 0.12
Nodes (16): 1. Executive Summary & Geographic Latency Reality, 2. The 10 Industry Standards & Optimization Laws, 3. Fizz & Brew Mandatory Pre-Query Verification Checklist, 4. Maintenance & Continuous Monitoring, Database Query Optimization & Performance Standards, Law 10: Atomic Single-Statement Stock Updates (`increment`/`decrement`), Law 1: Parallelize Independent Queries with `Promise.all()`, Law 2: Strict Projection (Banning `SELECT *` & Unbounded Relations) (+8 more)

### Community 12 - "services/api.ts"
Cohesion: 0.14
Nodes (18): App(), ViewMode, ThermalSlipModal(), ThermalSlipModalProps, Login(), LoginProps, WaiterCartItem, WaiterTablet() (+10 more)

### Community 13 - "shared/tsconfig.json"
Cohesion: 0.25
Nodes (7): compilerOptions, outDir, rootDir, extends, include, src/**/*, ../tsconfig.base.json

### Community 14 - "beveragePlaceholders.ts"
Cohesion: 0.15
Nodes (13): CategoryHeroCard(), CategoryHeroCardProps, ADDON_SVG, CategoryArt, FALOODA_SVG, FRAPPE_SVG, GELATO_SVG, getCategoryWatermarkKey() (+5 more)

### Community 15 - "compilerOptions"
Cohesion: 0.17
Nodes (11): compilerOptions, declaration, declarationMap, esModuleInterop, forceConsistentCasingInFileNames, module, moduleResolution, skipLibCheck (+3 more)

### Community 16 - "DiscountService.ts"
Cohesion: 0.47
Nodes (3): DiscountCalculationResult, DiscountService, PromotionRule

### Community 17 - "ProductGrid.tsx"
Cohesion: 0.33
Nodes (4): Category, Product, ProductGridProps, ProductVariant

### Community 20 - "OrderReceiptPanel.tsx"
Cohesion: 0.38
Nodes (4): CartItem, CartSidebarProps, OrderReceiptPanel(), OrderReceiptPanelProps

### Community 22 - "CashierPOS.tsx"
Cohesion: 0.15
Nodes (12): AdminPasswordModal(), AdminPasswordModalProps, CustomerModal(), CustomerModalProps, TenderModal(), TenderModalProps, KeyNavHandlers, useKeyboardNav() (+4 more)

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

### Community 38 - "receiptFormatter.ts"
Cohesion: 0.33
Nodes (9): CashierPOS(), formatDateSafe(), formatKotText(), formatPrice(), formatReceiptText(), padRow(), PaperWidth, ReceiptFormatInput (+1 more)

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

### Community 58 - "Review Focus"
Cohesion: 0.22
Nodes (8): Global Constraints, Menu & Category Management Implementation Plan, Review Focus, Task 1: Shared Zod Validation Schemas, Task 2: Backend Menu & Category CRUD Endpoints, Task 3: Frontend Admin API Client, Task 4: UI Modals for Category & Product Management, Task 5: End-to-End System Verification

### Community 59 - "ProductCard.tsx"
Cohesion: 0.40
Nodes (5): Product, ProductCard(), ProductCardProps, ProductVariant, getProductImage()

## Knowledge Gaps
- **330 isolated node(s):** `name`, `version`, `build`, `test`, `dev` (+325 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **11 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `api` connect `services/api.ts` to `adminApi.ts`, `CashierPOS.tsx`?**
  _High betweenness centrality (0.006) - this node is a cross-community bridge._
- **Why does `devDependencies` connect `devDependencies` to `dependencies`?**
  _High betweenness centrality (0.004) - this node is a cross-community bridge._
- **What connects `name`, `version`, `build` to the rest of the system?**
  _330 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `adminApi.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.06229508196721312 - nodes in this community are weakly interconnected._
- **Should `schemas.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.05723905723905724 - nodes in this community are weakly interconnected._
- **Should `orderController.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.14285714285714285 - nodes in this community are weakly interconnected._
- **Should `routes/api.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.0547945205479452 - nodes in this community are weakly interconnected._