-- Non-destructive migration: Website CMS (separate website product images, category banners, and carousel slides)
ALTER TABLE "Category"
  ADD COLUMN IF NOT EXISTS "bannerImageUrl" TEXT;

ALTER TABLE "Product"
  ADD COLUMN IF NOT EXISTS "websiteImageUrl" TEXT;

CREATE TABLE IF NOT EXISTS "WebsiteCarouselSlide" (
  "id" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "subtitle" TEXT,
  "imageUrl" TEXT,
  "linkUrl" TEXT,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "WebsiteCarouselSlide_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "WebsiteCarouselSlide_isActive_sortOrder_idx"
  ON "WebsiteCarouselSlide"("isActive", "sortOrder");

