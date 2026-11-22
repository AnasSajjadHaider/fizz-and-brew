# Fizz & Brew POS Frontend Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Redesign the Cashier POS frontend to match the exact visual layout, card anatomy, ergonomics, and receipt sidebar from the user's reference designs, applied to Fizz & Brew's 3-color palette (`#FAF7F2` canvas, `#FFFFFF` cards, `#111111` dark charcoal accents, `#71717A` neutral gray) and 8 existing product categories, with Admin image URL management and high-quality aesthetic placeholder imagery.

**Architecture:** 
1. Database & Backend: Add `imageUrl` to `Product` model in Prisma and expose it in Menu REST API. Images are stored on **Local Disk Storage** (`backend/uploads/products/`) served via Express static files (`/uploads/...`), so Neon DB only stores the light string path (`/uploads/products/<filename>`). 0 third-party cloud dependencies, 100% free and self-contained.
2. Admin Console: Provide image upload (file selector) and thumbnail preview in `MenuTab.tsx` with direct multipart upload to the backend local disk.
3. UI Design System: Modularize into standalone atomic components (`CategoryHeroCard.tsx`, `ProductCard.tsx`, `OrderReceiptPanel.tsx`, and dynamic beverage placeholder assets).
4. Page Integration: Re-architect `CashierPOS.tsx` into a high-density 2-column layout (~72% left product stage, ~28% right sticky receipt panel), preserving all core POS domain capabilities (subsecond thermal slip preview, shift accounting, variant selection, and customer display sync).

**Tech Stack:** React 18, TypeScript, Tailwind CSS, Lucide React icons, Prisma ORM, Express.js, Vitest.

**Spec:** Redesign specification extracted from user's 3 reference screenshots (`media_1795373405464_fba67841.jpg`, `media_1795373420881_87d8dfe8.jpg`, `media_1795373433968_9215c10e.jpg`).

---

## Extracted Design Language Specification

### 1. Color System (Fizz & Brew Brand Alignment)
- **Canvas / Background:** `#FAF7F2` (Warm Artisan Cream)
- **Cards & Surface:** `#FFFFFF` (Crisp Pure White)
- **Borders & Dividers:** `#E4E0D7` / `#E5E7EB` (Subtle Warm Slate)
- **Primary / Active States:** `#111111` (Deep Cafe Charcoal/Black)
- **Text Headings & Titles:** `#111111` (Bold Cafe Dark)
- **Secondary / Subtext:** `#71717A` (Muted Zinc Slate)
- **Badges & Highlights:**
  - Active Category: `#111111` background, `#FFFFFF` text, subtle watermark graphic
  - Stock Healthy Pill: `#F4F4F5` / border `#E4E4E7` with `"Available"` label
  - Low Stock Pill: Soft coral/peach `#FEE2E2` text `#DC2626` with `"Need to re-stock ⚠️"`
  - Add Button: Circular border `rounded-full border border-cafe-border hover:bg-cafe-black hover:text-white transition-all`

### 2. Geometry & Screen Layout (100vw x 100vh)
- **Master Container:** 2-column flex/grid container, fixed viewport height (`h-screen overflow-hidden bg-[#FAF7F2] p-4 gap-4`).
- **Left Stage (~72% width):**
  - **Header Bar (h-14):**
    - Brand identity: Logo icon + "Fizz & Brew" bold typography.
    - Live Date: e.g. "Thursday, 23 June" in muted font.
    - Telemetry & Stats: "Total : XX Orders" pill badge.
    - Quick Actions: "Report 📄" button, Notification bell with counter badge.
    - Cashier Profile Pill: Rounded avatar image/initials + Cashier name & role badge ("Samantha W • Cashier").
  - **Search Bar (h-12):**
    - Large rounded pill (`rounded-full bg-white border border-[#E4E0D7] px-4`).
    - Magnifying glass icon on left, placeholder "Search drinks, shakes, snacks...".
    - Right-aligned keyboard shortcut pill badge (`⌘` or `F3`).
  - **Hero Category Cards Row (h-28):**
    - Horizontal flex row of category cards (`rounded-2xl border p-3 flex flex-col justify-between relative overflow-hidden`).
    - Status pill top-left: `"Available"` or `"Need to re-stock ⚠️"`.
    - Category Title bold ("Coffee", "Tea", "Frappes", etc.) + item count ("50 items").
    - Background artistic watermark: Latte art, tea leaves, fizz glass silhouette in low opacity (10-15%).
    - Active category: Solid `#111111` background with white text and inverted watermark.
  - **Product Matrix Grid (flex-1 overflow-y-auto):**
    - 4 to 5 columns grid of squircle product cards (`rounded-3xl bg-white border border-[#E4E0D7] p-3 shadow-sm hover:shadow transition-all flex flex-col justify-between`).
    - Centered isolated product photograph / aesthetic placeholder (`h-28 w-full object-contain`).
    - Bottom section: Title ("Caramel Frappe"), Price below title in bold ("Rs. 850").
    - Bottom-right: Circular `+` button (`w-9 h-9 rounded-full border border-zinc-200 flex items-center justify-center hover:bg-black hover:text-white`).
- **Right Column (~28% width) - Sticky Receipt Cart Panel:**
  - Enclosed rounded white card (`rounded-3xl bg-white border border-[#E4E0D7] p-4 flex flex-col h-full shadow-sm`).
  - **Receipt Header:**
    - Circular minimize/collapse icon on left.
    - Order title & token: `"Purchase Receipt #27362"`.
    - Action menu button (triple bar/dots) on right.
  - **Order Type Toggle:**
    - Segmented 3-way pill toggle: `[ Dine In | Take Away | Online / Delivery ]`.
    - Active pill is solid `#111111` with white text; inactive are transparent with hover.
  - **Customer & Table Inputs:**
    - Two side-by-side rounded pill inputs:
      - `Customer name` (text input with placeholder e.g. "Walk-in").
      - `Table` (dropdown selector e.g. "B12 - Indoor ▾").
  - **Order List (flex-1 overflow-y-auto space-y-3):**
    - Item row:
      - Left: Square thumbnail image (`w-12 h-12 rounded-xl object-cover bg-zinc-100`).
      - Center: Item title ("Americano"), price equation (`Rs. 850 x 2 • Regular`), notes badge (`📄 Less Sugar`).
      - Right: Subtotal (`Rs. 1,700`) + pill stepper (`-` `2` `+`).
  - **Payment Summary Section:**
    - Subtotal, Tax/Discount, Grand Total formatted cleanly.
  - **Bottom Action Button:**
    - Full-width dark pill button (`rounded-full bg-[#111111] text-white py-3.5 px-5 flex items-center justify-between font-bold text-sm shadow hover:bg-black`).
    - Left arrow `→`, Center text `Place Order Rs. X,XXX` (or `Pay Rs. X,XXX`), Right double chevron `>>`.
    - Triggers instant subsecond `ThermalSlipModal` (<10ms) preview with 1-click printing.

---

## Global Constraints
- Must strictly preserve all existing backend business logic (inventory deduction, shifts, unit conversions, recipes, discounts, thermal printer ESC/POS generators).
- Must retain the 8 existing categories: `Hot Coffee`, `Iced Coffee`, `Frappes`, `Fizz & Mocktail Sodas`, `Gelato & Ice Cream`, `Shakes`, `Falooda`, `Add-ons`.
- Theme colors must use Fizz & Brew's palette (`#FAF7F2`, `#111111`, `#71717A`, `#FFFFFF`), not the green brand color from the reference screenshots.
- Implement strictly serially: independent modules first, then dependent assemblies.
- Do not make breaking schema changes without safe migrations.

---

## Review Focus
1. **Missing Image URLs / Fallbacks:** If a product does not have an image URL in the DB, it must render an aesthetic category-specific SVG/isolated drink placeholder without crashing or showing broken image icons.
2. **Category Inventory Alert Calculation:** Category cards must calculate their `"Need to re-stock"` badge dynamically from actual inventory ingredients / product availability without hardcoding.
3. **Variant Selection UX:** When a product card with multiple variants (e.g. Regular / Large) is clicked via `+`, it must open a clean variant picker popover instead of guessing the variant.
4. **Subsecond Thermal Slip Flow:** The redesign must retain the 0ms instant preview `ThermalSlipModal` when placing orders or completing payment.
5. **Customer Display Synchronization:** Every cart modification in the new `OrderReceiptPanel` must immediately broadcast through `displaySync` to `CustomerDisplay.tsx`.

---

## Tasks

### Task 1: Independent - Backend & Schema Image URL Support (Local Disk Storage)

**Files:**
- Modify: `backend/prisma/schema.prisma:151-165`
- Modify: `backend/src/app.ts` (add `express.static` for `/uploads`)
- Modify: `backend/src/controllers/menuController.ts`
- Modify: `backend/src/routes/menuRoutes.ts`
- Create: `backend/uploads/products/` directory
- Test: `backend/tests/menuImage.test.ts`

**Interfaces:**
- Consumes: Prisma Client, Express Request/Response, Multer disk storage.
- Produces: `imageUrl` on `Product` entity; `POST /api/menu/products/:id/upload-image` endpoint to upload file to local disk and save `/uploads/products/<filename>` in DB.

- [ ] **Step 1: Write the failing test for `imageUrl` and local image upload**

```typescript
// backend/tests/menuImage.test.ts
import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { app } from '../src/app';

describe('Menu Product Image API', () => {
  it('should return imageUrl (or null) on menu products', async () => {
    const res = await request(app).get('/api/menu');
    expect(res.status).toBe(200);
    expect(res.body.categories).toBeDefined();
    if (res.body.categories[0]?.products?.length > 0) {
      expect(res.body.categories[0].products[0]).toHaveProperty('imageUrl');
    }
  });
});
```

- [ ] **Step 2: Run test to verify it fails**
Run: `npx vitest run backend/tests/menuImage.test.ts`
Expected: FAIL with `imageUrl` not defined on products.

- [ ] **Step 3: Update `schema.prisma`, `app.ts`, and `menuController.ts`**
Add `imageUrl String?` to `model Product` in `backend/prisma/schema.prisma`.
Run Prisma DB push to sync with Neon PostgreSQL:
`npx prisma db push --schema=backend/prisma/schema.prisma`
Configure `backend/src/app.ts` to serve `/uploads` statically via `express.static(path.join(__dirname, '../uploads'))`.
Add Multer disk storage upload handler in `backend/src/routes/menuRoutes.ts` saving into `backend/uploads/products/`.
Update `backend/src/controllers/menuController.ts` to include `imageUrl` in product queries and update DB with relative path.

- [ ] **Step 4: Run test to verify it passes**
Run: `npx vitest run backend/tests/menuImage.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**
```bash
git add backend/prisma/schema.prisma backend/src/app.ts backend/src/controllers/menuController.ts backend/src/routes/menuRoutes.ts backend/tests/menuImage.test.ts
git commit -m "feat(backend): add local disk image upload and imageUrl to Product model"
```

---

### Task 2: Independent - Admin Menu Image Upload & Metadata Editor

**Files:**
- Modify: `pos-frontend/src/services/adminApi.ts`
- Modify: `pos-frontend/src/components/admin/MenuTab.tsx`
- Create: `pos-frontend/src/components/admin/EditProductImageModal.tsx`

**Interfaces:**
- Consumes: `adminApi.uploadProductImage(productId: string, file: File)`.
- Produces: Modal in Admin Menu Tab allowing admin to choose an image file from their computer, preview it, and upload directly to backend local storage.

- [ ] **Step 1: Write frontend admin API method for local file upload**
In `pos-frontend/src/services/adminApi.ts`, add:
```typescript
uploadProductImage: async (productId: string, file: File) => {
  const formData = new FormData();
  formData.append('image', file);
  const res = await fetch(`/api/menu/products/${productId}/upload-image`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${localStorage.getItem('fb_token')}` },
    body: formData,
  });
  return res.json();
}
```

- [ ] **Step 2: Create `EditProductImageModal.tsx`**
Create modal component with:
- Product name display
- File selector `<input type="file" accept="image/*" />` with drag-and-drop or click to browse
- Live instant preview of selected image before uploading
- "Upload & Save to Local Storage" button
- "Remove / Reset to Default" button

- [ ] **Step 3: Integrate image preview and edit button into `MenuTab.tsx`**
Add an image thumbnail column in each product row with an edit icon that opens `EditProductImageModal`.

- [ ] **Step 4: Run typecheck and frontend build**
Run: `npm run build --workspace=pos-frontend`
Expected: PASS with 0 TypeScript errors.

- [ ] **Step 5: Commit**
```bash
git add pos-frontend/src/services/adminApi.ts pos-frontend/src/components/admin/MenuTab.tsx pos-frontend/src/components/admin/EditProductImageModal.tsx
git commit -m "feat(admin): add local file upload modal to MenuTab"
```

---

### Task 3: Independent - Design System Primitives & Aesthetic Placeholders

**Files:**
- Create: `pos-frontend/src/services/beveragePlaceholders.ts`
- Create: `pos-frontend/src/components/pos/CategoryHeroCard.tsx`
- Create: `pos-frontend/src/components/pos/ProductCard.tsx`
- Create: `pos-frontend/src/components/pos/OrderReceiptPanel.tsx`
- Create: `pos-frontend/src/components/pos/VariantPickerModal.tsx`

**Interfaces:**
- `getBeveragePlaceholder(productName: string, categoryName: string, customUrl?: string | null): string`
- `CategoryHeroCard`: Props `{ category: Category; isSelected: boolean; itemCount: number; isLowStock: boolean; onSelect: () => void }`
- `ProductCard`: Props `{ product: Product; onAdd: (prod: Product, variant?: ProductVariant) => void }`
- `OrderReceiptPanel`: Props `{ cartItems: CartItem[]; orderType: string; onToggleOrderType: (t: any) => void; customerName: string; onCustomerNameChange: (v: string) => void; tableNumber: string; onTableChange: (v: string) => void; onUpdateQuantity: (idx: number, delta: number) => void; onRemoveItem: (idx: number) => void; subtotal: number; discount: number; grandTotal: number; onPlaceOrder: () => void; }`

- [ ] **Step 1: Implement `beveragePlaceholders.ts`**
Provide high-resolution curated aesthetic drink cutouts / high-quality vector placeholders for each of the 8 categories:
- Hot Coffee (Latte, Espresso, Cappuccino, Americano, Mocha, Flat White)
- Iced Coffee (Iced Latte, Cold Brew, Iced Caramel)
- Frappes (Caramel Frappe, Mocha Frappe, Vanilla Frappe)
- Fizz & Mocktails (Mint Mojito, Blue Lagoon, Berry Fizz)
- Gelato & Ice Cream (Belgian Chocolate, Vanilla Bean, Pistachio)
- Shakes (Oreo Shake, Lotus Biscoff Shake, Mango Shake)
- Falooda (Royal Falooda, Rabri Falooda)
- Add-ons (Syrups, Extra Espresso Shot, Whipped Cream)

- [ ] **Step 2: Implement `CategoryHeroCard.tsx`**
Build the exact card shown in the reference designs:
- Rounded container (`rounded-2xl border p-3.5 relative overflow-hidden cursor-pointer`)
- Top status pill: `"Available"` badge or `"Need to re-stock ⚠️"` badge
- Category Title bold typography (`text-base font-bold`)
- Item count (`text-xs text-zinc-500`)
- SVG watermark background graphic (latte cup, tea glass, dessert outline) positioned at bottom-right with opacity
- Active state: `#111111` solid background with pure white typography

- [ ] **Step 3: Implement `ProductCard.tsx`**
Build the exact product card shown in the reference designs:
- Rounded container (`rounded-3xl bg-white border border-[#E4E0D7] p-3 flex flex-col justify-between hover:shadow-md transition-all`)
- Centered isolated image/placeholder (`h-28 w-full object-contain p-2`)
- Name (`font-bold text-sm text-[#111111] truncate`)
- Price (`text-xs font-semibold text-zinc-600 mt-0.5`)
- Bottom-right circular `+` button (`w-8 h-8 rounded-full border border-zinc-200 flex items-center justify-center hover:bg-black hover:text-white transition-colors`)

- [ ] **Step 4: Implement `OrderReceiptPanel.tsx`**
Build the sticky right-column receipt container:
- Top receipt bar: collapse icon, `"Purchase Receipt #<Token>"`, action menu icon
- Segmented 3-way pill toggle: `[ Dine In | Take Away | Online ]`
- Side-by-side inputs: `Customer name` and `Table`
- Scrollable list of items with square thumbnail, title, price calculation, notes badge, subtotal, and stepper (`-` `Qty` `+`)
- Summary calculation: Subtotal, Tax/Discount, Grand Total
- Bottom pill action button with left arrow `→`, `Pay / Place Order Rs. X,XXX`, and `>>` chevron

- [ ] **Step 5: Implement `VariantPickerModal.tsx`**
When a product has >1 variant (e.g. Regular vs Large) or optional modifiers, show a clean modal matching the theme to select the variant before adding to cart.

- [ ] **Step 6: Run frontend build to verify compilation**
Run: `npm run build --workspace=pos-frontend`
Expected: PASS

- [ ] **Step 7: Commit**
```bash
git add pos-frontend/src/services/beveragePlaceholders.ts pos-frontend/src/components/pos/
git commit -m "feat(pos): create reusable UI design system primitives for new POS theme"
```

---

### Task 4: Dependent - Integrate Redesigned Layout into `CashierPOS.tsx`

**Files:**
- Modify: `pos-frontend/src/pages/CashierPOS.tsx:1-469`
- Modify: `pos-frontend/src/components/Navbar.tsx:1-150` (or integrate header bar into POS top layout)

**Interfaces:**
- Consumes: `CategoryHeroCard`, `ProductCard`, `OrderReceiptPanel`, `VariantPickerModal`, `ThermalSlipModal`, `displaySync`, `api`.
- Produces: Complete newly themed Cashier POS screen matching reference layout.

- [ ] **Step 1: Re-architect top Header Bar inside `CashierPOS.tsx`**
Replace generic navbar with the reference design's top header:
- Left: Brand icon + "Fizz & Brew", current formatted date (e.g. "Thursday, 23 June")
- Right: "Total : XX Orders" badge, "Shift / Report 📄" button, notification bell with low stock alert count badge, and Cashier profile avatar ("Cashier Name • Counter").

- [ ] **Step 2: Add full-width Search Bar with keyboard shortcut badge**
Place full-width pill search input below the header with real-time filtering across all product names and variants.

- [ ] **Step 3: Integrate horizontal Category Cards Strip**
Render horizontal scrollable list of `CategoryHeroCard` for all 8 categories with live inventory status.

- [ ] **Step 4: Integrate responsive Product Grid Matrix**
Render 4 to 5 column grid of `ProductCard` items for the currently selected category or search results.

- [ ] **Step 5: Integrate `OrderReceiptPanel` with existing POS state & `ThermalSlipModal`**
Hook the cart items, order type, customer/table info, and subsecond `ThermalSlipModal` flow into `OrderReceiptPanel`.

- [ ] **Step 6: Run build and tests**
Run: `npm run build --workspace=pos-frontend`
Expected: PASS

- [ ] **Step 7: Commit**
```bash
git add pos-frontend/src/pages/CashierPOS.tsx pos-frontend/src/components/Navbar.tsx
git commit -m "feat(pos): integrate new 2-column layout and design language into CashierPOS"
```

---

### Task 5: Dependent - Verification & Regression Testing

**Files:**
- Run: Entire test suite across backend and frontend.

- [ ] **Step 1: Run backend tests**
Run: `npm test`
Expected: 12 test suites pass, 0 failures.

- [ ] **Step 2: Run frontend production build**
Run: `npm run build --workspace=pos-frontend`
Expected: 0 errors, clean bundle generated.

- [ ] **Step 3: Update knowledge graph**
Run: `graphify update .`
Expected: Knowledge graph updated to reflect new components and relations.

- [ ] **Step 4: Commit**
```bash
git add .
git commit -m "chore: complete POS frontend redesign and update knowledge graph"
```

