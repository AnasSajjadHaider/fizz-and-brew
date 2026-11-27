# Dynamic Add-ons & Toppings Management Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Provide a full dynamic Admin UI and backend APIs for managing Modifier Groups (`Coffee Add-ons`, `Extra Toppings`, etc.), individual Modifiers (name, extra price, linked inventory ingredient, deduction quantity), and category-level assignment, completing the purchase-to-sale inventory lifecycle.

**Architecture:** Add CRUD + category-assignment endpoints in `backend/src/controllers/menuController.ts` and `backend/src/routes/api.ts` protected by `ADMIN` RBAC and Zod validation. Add a `ModifiersManagerModal` in `pos-frontend/src/components/admin/ModifiersManagerModal.tsx` accessible from `MenuTab.tsx`.

**Tech Stack:** Prisma, Express, Zod, TypeScript, React, Tailwind CSS.

---

### Task 1: Backend Modifier Group & Modifier CRUD + Assignment APIs
- **Files:** `backend/src/controllers/menuController.ts`, `backend/src/routes/api.ts`
- **Endpoints:**
  - `GET /api/menu/modifier-groups`
  - `POST /api/menu/modifier-groups`
  - `PATCH /api/menu/modifier-groups/:id`
  - `DELETE /api/menu/modifier-groups/:id`
  - `POST /api/menu/modifier-groups/:id/modifiers`
  - `PATCH /api/menu/modifiers/:id`
  - `DELETE /api/menu/modifiers/:id`
  - `PUT /api/menu/modifier-groups/:id/assign` (assigns group to all products in selected `categoryIds`)

### Task 2: Frontend `ModifiersManagerModal` & `MenuTab.tsx` Integration
- **Files:** `pos-frontend/src/components/admin/ModifiersManagerModal.tsx`, `pos-frontend/src/components/admin/MenuTab.tsx`
- **Features:**
  - Create/delete Modifier Groups
  - Add/edit/delete Modifiers with Name, Extra Price (Rs.), Linked Ingredient, and Deduction Qty
  - Assign Modifier Group to Categories via checkboxes

