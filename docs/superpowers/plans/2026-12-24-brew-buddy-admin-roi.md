# Brew Buddy Admin Control & ROI Attribution Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Track `addedViaBuddy` on online orders, let POS Admin configure Brew Buddy's spotlight/most-demanding items via `WebsiteConfig.buddyConfig`, and provide a live ROI Showcase Report in POS Admin proving Buddy-driven revenue vs direct sales.

**Architecture:** `OrderItem.addedViaBuddy` records whether an online order item was added through Brew Buddy or directly from the menu using the existing `createPublicOrder` call (zero extra Vercel requests). `WebsiteConfig.buddyConfig` stores owner controls returned in the existing cached `getPublicConfig` response. `pos-frontend` renders a new `Brew Buddy & ROI` sub-tab inside `WebsiteSettingsPanel` with live KPIs, top Buddy-sold items, printable/copyable pitch summary, and product push toggles.

**Tech Stack:** Prisma (PostgreSQL), Zod (`@fizz-and-brew/shared`), Express/TypeScript (`backend`), Next.js (`website`), React/Vite (`pos-frontend`), Vitest.

## Global Constraints

- **Zero Extra Vercel Load:** Website reads `buddyConfig` from the existing `getPublicConfig` payload and sends `addedViaBuddy` inside the existing `createPublicOrder` payload.
- **Non-Destructive Schema Sync:** Modifying `backend/prisma/schema.prisma` requires providing the exact `ALTER TABLE` SQL for Production Neon DB before pushing to `main`.
- **Null-Safe Fallbacks:** Existing `OrderItem` rows default `addedViaBuddy = false`; `WebsiteConfig.buddyConfig = null` falls back to `DEFAULT_BUDDY_SALES_CONFIG`.

## Review Focus

- **Unconfigured `buddyConfig` (`null`):** Website must fall back cleanly to `DEFAULT_BUDDY_SALES_CONFIG` without hiding Brew Buddy.
- **Zero Online Orders / Zero Buddy Orders:** `getBuddyRoiReport` must return `0` for averages and `0%` for shares/AOV lift without `NaN` or division-by-zero.
- **Cancelled Orders:** Cancelled online orders (`status === 'CANCELLED'`) must be excluded from ROI revenue and item counts.

---

### Task 1: Schema & Shared Zod Contracts

**Files:**
- Modify: `backend/prisma/schema.prisma` (`WebsiteConfig`, `OrderItem`)
- Modify: `shared/src/schemas.ts` (`OrderItemInputSchema`, `UpdateWebsiteConfigSchema`, `BuddyRemoteConfigSchema`)

- [ ] **Step 1:** Add `buddyConfig Json?` to `WebsiteConfig` and `addedViaBuddy Boolean @default(false)` to `OrderItem` in `backend/prisma/schema.prisma`.
- [ ] **Step 2:** Add `addedViaBuddy: z.boolean().optional()` to `OrderItemInputSchema`, export `BuddyRemoteConfigSchema` & `BuddyRemoteConfig`, and add `buddyConfig: BuddyRemoteConfigSchema.optional().nullable()` to `UpdateWebsiteConfigSchema` in `shared/src/schemas.ts`.
- [ ] **Step 3:** Run `npx prisma generate --schema=backend/prisma/schema.prisma` and `npm run build` (builds `shared` and `backend`).

---

### Task 2: Backend Public Config, Order Attribution & Admin ROI Endpoint

**Files:**
- Modify: `backend/src/controllers/websiteController.ts` (`getPublicConfig`, `updateWebsiteConfig`, `getBuddyRoiReport`)
- Modify: `backend/src/controllers/publicOrderController.ts` (`createPublicOrder`)
- Modify: `backend/src/routes/api.ts` (register `GET /admin/website/buddy-report`)
- Test: `backend/src/controllers/__tests__/buddyRoi.test.ts`

- [ ] **Step 1:** Write failing unit tests in `backend/src/controllers/__tests__/buddyRoi.test.ts` for `computeBuddyRoiMetrics` (empty orders -> 0s without `NaN`; mixed Buddy & Direct orders -> exact revenue, item counts, AOV, and lift %).
- [ ] **Step 2:** Run Vitest on `buddyRoi.test.ts` and verify FAIL.
- [ ] **Step 3:** Implement `computeBuddyRoiMetrics` & `getBuddyRoiReport` in `websiteController.ts`, expose `buddyConfig` in `getPublicConfig` and `updateWebsiteConfig`, persist `addedViaBuddy` in `publicOrderController.ts`, and mount `/admin/website/buddy-report` in `api.ts`.
- [ ] **Step 4:** Run Vitest on `buddyRoi.test.ts` and verify PASS.

---

### Task 3: Website Cart Attribution & Remote Config Sync

**Files:**
- Modify: `website/src/lib/api.ts` (`PublicConfigDTO.buddyConfig`)
- Modify: `website/src/context/CartContext.tsx` (`AddToCartInput.addedViaBuddy`, `CartItem.addedViaBuddy`)
- Modify: `website/src/app/checkout/page.tsx` (pass `addedViaBuddy` in `items`)
- Modify: `website/src/lib/buddySalesEngine.ts` (support `spotlightProductIds` / `mostDemandingProductIds` priority matching)
- Modify: `website/src/components/BrewBuddy.tsx` (pass `addedViaBuddy: true`, respect `publicConfig?.buddyConfig`)

- [ ] **Step 1:** Add `addedViaBuddy?: boolean` to `CartContext`, `checkout/page.tsx`, and `BrewBuddy.tsx`.
- [ ] **Step 2:** Support `spotlightProductIds` and `mostDemandingProductIds` in `buddySalesEngine.ts` and respect `buddyConfig?.enabled === false` in `BrewBuddy.tsx`.
- [ ] **Step 3:** Verify `tsc -p website/tsconfig.json --noEmit` and `vitest` on `website/src/lib/__tests__`.

---

### Task 4: POS Admin `Brew Buddy & ROI` Panel + Showcase Report

**Files:**
- Modify: `pos-frontend/src/services/adminApi.ts` (`getBuddyRoiReport`, `updateWebsiteConfig` `buddyConfig`)
- Create: `pos-frontend/src/components/admin/BrewBuddyAdminPanel.tsx`
- Modify: `pos-frontend/src/components/admin/WebsiteSettingsPanel.tsx` (add `BUDDY` sub-tab)

- [ ] **Step 1:** Add `BuddyRoiReportDTO` and `adminApi.getBuddyRoiReport(days)` in `pos-frontend/src/services/adminApi.ts`.
- [ ] **Step 2:** Create `BrewBuddyAdminPanel.tsx` with ROI Showcase Cards (Buddy Revenue, Direct Revenue, Buddy Share %, AOV Lift, Top Buddy Items table), Copyable/Printable Showcase Summary, and Owner Controls (Enable Buddy, Push Spotlight Items, Most Demanding Items, Upsell Threshold).
- [ ] **Step 3:** Wire `'BUDDY'` sub-tab (`Brew Buddy & ROI`) into `WebsiteSettingsPanel.tsx`.
- [ ] **Step 4:** Verify `tsc -p pos-frontend/tsconfig.json --noEmit` and `npm --prefix pos-frontend run build`.

