# App Footer, Mobile Scroll Fix & Customers Table Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix mobile bottom-scroll clipping across the Admin Panel, add a mobile-optimized `Developed by systemsten.com` + `systems | ten` wordmark footer (linked to `https://systemsten.vercel.app/`) across both the Admin Panel and the full app, and restore `CustomersTab` to a clean bordered data table on mobile.

**Architecture:** Create a reusable `Footer.tsx` component with the `systems | ten` text-logo wordmark, switch `h-screen` to `h-[100dvh]` + generous bottom padding on scrollable `<main>` containers to fix mobile scroll cutoff, and render `CustomersTab` as a bordered `<table>` across all viewports.

**Tech Stack:** React 18, TypeScript, Tailwind CSS 3.4.

---

## Global Constraints

- **No backend/DB/logic changes:** Pure UI/layout additions and fixes.
- **Company branding:** `Developed by` + `systemsten.com` + `systems | ten` text-only wordmark linked to `https://systemsten.vercel.app/`.
- **CustomersTab mobile view:** Clean bordered table (`table` with subtle cell dividers), not vertical cards.

---

### Task 1: Create Reusable `Footer.tsx` Component

**Files:**
- Create: `pos-frontend/src/components/Footer.tsx`

- [ ] **Step 1: Create `Footer` component with `systems | ten` text wordmark**
  - Props: `compact?: boolean`, `className?: string`.
  - Renders `Developed by` + `<a href="https://systemsten.vercel.app/" target="_blank" rel="noopener noreferrer">` containing `systemsten.com` and the `systems | ten` text-logo badge (`bg-[#0E0E0E]` pill with `systems` in `#EAEAEA`, `|` in `#737373`, `ten` in `#FF4518`).
  - Mobile-friendly flex-wrap centering with zero horizontal overflow.

---

### Task 2: Fix Mobile Bottom Scroll & Add Footer to `AdminDashboard.tsx`

**Files:**
- Modify: `pos-frontend/src/pages/AdminDashboard.tsx`

- [ ] **Step 1: Replace `h-screen` with `h-[100dvh]` on outer container and add `pb-10 sm:pb-6` to `<main>`**
  - Ensures mobile browsers with dynamic address bars never clip the bottom of `OverviewTab` or other tall tabs.
- [ ] **Step 2: Render `<Footer />` at the bottom of `<main>` inside `AdminDashboard.tsx`**
  - Placed inside the scrollable `max-w-7xl` container so it appears cleanly at the bottom of every admin tab.

---

### Task 3: Add `Footer` Across All App Pages & Fix `h-[100dvh]`

**Files:**
- Modify: `pos-frontend/src/pages/Login.tsx`
- Modify: `pos-frontend/src/pages/CashierPOS.tsx`
- Modify: `pos-frontend/src/pages/WaiterTablet.tsx`
- Modify: `pos-frontend/src/pages/CustomerDisplay.tsx`

- [ ] **Step 1: Add `<Footer compact />` inside `Login.tsx` card footer and use `min-h-[100dvh]`**
- [ ] **Step 2: Add `<Footer compact />` to `CashierPOS.tsx`, `WaiterTablet.tsx`, and `CustomerDisplay.tsx` with `h-[100dvh]`**

---

### Task 4: Restore `CustomersTab.tsx` Mobile View to Bordered Data Table

**Files:**
- Modify: `pos-frontend/src/components/admin/CustomersTab.tsx`

- [ ] **Step 1: Remove `md:hidden` vertical cards and render the `<table>` on all screen sizes**
- [ ] **Step 2: Add clean spreadsheet-like cell borders (`border-r border-cafe-border/60 last:border-r-0`) and compact mobile padding (`py-2 px-2.5 sm:py-3 sm:px-4`, `whitespace-nowrap`) inside `overflow-x-auto` wrapper**

---

### Task 5: Build Verification & Graphify Update

- [ ] **Step 1: Run `npm run build` in `pos-frontend`**
- [ ] **Step 2: Run `graphify update .`**

