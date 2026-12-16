# Fizz & Brew — Remaining To-Dos

_Last updated: 2026-12-16_

---

## Completed
- [x] Inventory item delete auto-unlinks from recipes & modifiers while preserving accounting/stock logs
- [x] Category-level Tax ON/OFF toggle (`Category.isTaxable`), `[No Tax]` cart & receipt display (POS + Website + Thermal 80mm/58mm)
- [x] Cash drawer auto-open disabled on Counter PC
- [x] Category tax settings configured on Production (`Soda`, `Ice Creams` set to Tax OFF)
- [x] Cloudinary integration configured on local & Vercel (Preview + Production)
- [x] Smart Hybrid Delete for `ModifierGroup` / `Modifier` (`isActive` flag)
- [x] Website Management CMS in Admin (`Settings`, `Menu & Images`, `Category Banners`, `Carousels`)
- [x] Production Neon DB schema synced (`isTaxable`, `ModifierGroup.isActive`, `Modifier.isActive`, `bannerImageUrl`, `websiteImageUrl`, `WebsiteCarouselSlide`)

---

## Pending To-Dos

### 1. Website Assets & Carousel UI
- [ ] Upload dedicated website product images and category banners in **Admin → Website Management** (saves to Cloudinary).
- [ ] Add Carousel slider UI to `website/src/components/HomeClient.tsx` to render `publicConfig.carouselSlides` when slides are active.

