# Website Management CMS Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Decouple Website product images from POS product images, and build a full **Website Management** section in the Admin Panel for managing category-wise website menu items & images, category banners, and website carousels (backed by Cloudinary & Neon PostgreSQL).

**Architecture:** Extend `Category` (`bannerImageUrl`), `Product` (`websiteImageUrl`), and add `WebsiteCarouselSlide` in Prisma/PostgreSQL. Reuse `cloudinaryService.ts` for all website image uploads so Neon DB stores only lightweight CDN URLs. Expand `WebsiteSettingsPanel.tsx` into a tabbed Website Management console (`Settings`, `Menu & Images`, `Category Banners`, `Carousels`), and consume `bannerImageUrl`, `websiteImageUrl`, and `carouselSlides` in `website/`.

**Tech Stack:** TypeScript 5.5, Prisma ORM 5.20, PostgreSQL (Neon), Express 4.21, Cloudinary REST API, React 18, Next.js 15, Tailwind CSS 3.4, Vitest.

## Global Constraints

- **POS Images Untouched:** `Product.imageUrl` remains strictly for POS; `Product.websiteImageUrl` is managed independently for the website.
- **English Only:** Standard English across all UI labels, comments, and errors.
- **3-Color Light Palette:** `#FAF7F2`, `#111111`, `#71717A` / `#E4E0D7` in Admin UI.
- **Cloudinary First:** All new website images (product images, category banners, carousel slides) upload via `uploadImageToCloudinary` when configured.
- **Production DB Sync Warning:** Provide exact non-destructive `ALTER TABLE` / `CREATE TABLE` SQL (`manual_website_cms.sql`) for Production Neon DB before pushing to `main`.

---

### Task 1: Database Schema, Migration SQL & Shared Types

**Files:**
- Modify: `backend/prisma/schema.prisma` (`Category`, `Product`, new `WebsiteCarouselSlide`)
- Create: `backend/prisma/migrations/manual_website_cms.sql`
- Modify: `shared/src/schemas.ts` & `shared/src/types.ts`

**Interfaces:**
- Produces:
  - `Category.bannerImageUrl?: string | null`
  - `Product.websiteImageUrl?: string | null`
  - `WebsiteCarouselSlide` model (`id`, `title`, `subtitle`, `imageUrl`, `linkUrl`, `sortOrder`, `isActive`, `createdAt`, `updatedAt`)
  - `CreateCarouselSlideSchema`, `UpdateCarouselSlideSchema`, `WebsiteCarouselSlideDTO`

- [ ] **Step 1:** Add `bannerImageUrl String?` to `Category`, `websiteImageUrl String?` to `Product`, and `model WebsiteCarouselSlide` to `backend/prisma/schema.prisma`.
- [ ] **Step 2:** Create non-destructive `backend/prisma/migrations/manual_website_cms.sql` and apply to Dev Neon DB (`fizzandbrew-dev`), then regenerate Prisma Client.
- [ ] **Step 3:** Add Zod schemas & DTOs in `shared/src/schemas.ts` and `shared/src/types.ts`, and run `npm run build --workspace=shared`.

---

### Task 2: Backend Website CMS APIs & Public Endpoints

**Files:**
- Modify: `backend/src/controllers/menuController.ts` (`getMenu` `channel=website` returns `bannerImageUrl` & resolves `imageUrl: prod.websiteImageUrl ?? prod.imageUrl`; POS `getMenu` also includes `websiteImageUrl` for Admin)
- Modify: `backend/src/controllers/websiteController.ts` (add `uploadWebsiteProductImage`, `removeWebsiteProductImage`, `uploadCategoryBanner`, `removeCategoryBanner`, `listCarouselSlides`, `createCarouselSlide`, `updateCarouselSlide`, `deleteCarouselSlide`, `uploadCarouselSlideImage`; update `getPublicConfig` to return active `carouselSlides`)
- Modify: `backend/src/routes/api.ts` (register protected `SUPER_ADMIN` routes under `/api/admin/website/...`)
- Create: `backend/tests/websiteCms.test.ts`

- [ ] **Step 1:** Write failing integration tests in `backend/tests/websiteCms.test.ts` covering:
  - Creating, updating, listing, and deleting carousel slides (`SUPER_ADMIN` only; `403` for non-admin)
  - Public `GET /api/public/config` returning active `carouselSlides` ordered by `sortOrder`
  - `GET /api/menu?channel=website` returning `bannerImageUrl` and preferring `websiteImageUrl` over `imageUrl`
- [ ] **Step 2:** Run `npm test --workspace=backend -- tests/websiteCms.test.ts` to verify FAIL.
- [ ] **Step 3:** Implement controllers and routes in `menuController.ts`, `websiteController.ts`, and `api.ts`.
- [ ] **Step 4:** Run `npm test --workspace=backend -- tests/websiteCms.test.ts` and `npm run build --workspace=backend` to verify PASS.

---

### Task 3: Admin Panel Website Management Console

**Files:**
- Modify: `pos-frontend/src/services/adminApi.ts` (add website product image, category banner, and carousel slide API methods)
- Modify: `pos-frontend/src/components/admin/WebsiteSettingsPanel.tsx` (add 4 clean sub-tabs: `Settings`, `Menu & Images`, `Category Banners`, `Carousels`)
- Create: `pos-frontend/src/components/admin/WebsiteMenuManager.tsx` (category-grouped product list with `showOnWebsite` toggle, dedicated Website Image upload/remove, and `+ Add Item` modal trigger)
- Create: `pos-frontend/src/components/admin/WebsiteBannersAndCarousels.tsx` (category banner uploader/remover + carousel slide CRUD & image uploader)

- [ ] **Step 1:** Add API methods to `pos-frontend/src/services/adminApi.ts`.
- [ ] **Step 2:** Build `WebsiteMenuManager.tsx` and `WebsiteBannersAndCarousels.tsx` matching the 3-color light palette (`#FAF7F2`, `#111111`, `#71717A`).
- [ ] **Step 3:** Wire sub-tabs into `WebsiteSettingsPanel.tsx` and verify `npm run build --workspace=pos-frontend`.

---

### Task 4: Public Website Integration (`website/`)

**Files:**
- Modify: `website/src/lib/api.ts` (`WebsiteCategoryDTO.bannerImageUrl`, `PublicConfigDTO.carouselSlides`)
- Modify: `website/src/components/HomeClient.tsx` / `website/src/components/MenuClient.tsx` (render `cat.bannerImageUrl` when set, falling back to static category banners; add optional `CarouselSection` when `carouselSlides.length > 0`)

- [ ] **Step 1:** Update `WebsiteCategoryDTO` and `PublicConfigDTO` in `website/src/lib/api.ts`.
- [ ] **Step 2:** Render dynamic category banners & active carousel slides in `website/src/components/HomeClient.tsx` / `MenuClient.tsx`.
- [ ] **Step 3:** Run `npm run build --workspace=website` and `npm test --workspace=backend`, then `graphify update .`.

