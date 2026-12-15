-- Non-destructive migration for Fizz & Brew Website & Online Ordering
-- Safe to run in Production Neon SQL Editor (idempotent; preserves all existing data)

-- 1. Create OnlineFulfillmentType enum if it does not already exist
DO $$
BEGIN
  CREATE TYPE "OnlineFulfillmentType" AS ENUM ('PICKUP', 'DELIVERY');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- 2. Product: website visibility flag + composite index
ALTER TABLE "Product"
  ADD COLUMN IF NOT EXISTS "showOnWebsite" BOOLEAN NOT NULL DEFAULT true;

CREATE INDEX IF NOT EXISTS "Product_isActive_showOnWebsite_categoryId_idx"
  ON "Product"("isActive", "showOnWebsite", "categoryId");

-- 3. ProductVariant: optional website price override
ALTER TABLE "ProductVariant"
  ADD COLUMN IF NOT EXISTS "websitePrice" DECIMAL(12, 2);

-- 4. Order: allow nullable creator for public online orders + online ordering fields & indexes
ALTER TABLE "Order"
  ALTER COLUMN "createdByUserId" DROP NOT NULL;

ALTER TABLE "Order"
  ADD COLUMN IF NOT EXISTS "fulfillmentType" "OnlineFulfillmentType",
  ADD COLUMN IF NOT EXISTS "deliveryAddress" TEXT,
  ADD COLUMN IF NOT EXISTS "deliveryNotes" TEXT,
  ADD COLUMN IF NOT EXISTS "deliveryFee" DECIMAL(12, 2) NOT NULL DEFAULT 0.0,
  ADD COLUMN IF NOT EXISTS "idempotencyKey" TEXT,
  ADD COLUMN IF NOT EXISTS "dispatchedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "cancelReason" TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS "Order_idempotencyKey_key"
  ON "Order"("idempotencyKey");

CREATE INDEX IF NOT EXISTS "Order_orderType_status_createdAt_idx"
  ON "Order"("orderType", "status", "createdAt" DESC);

CREATE INDEX IF NOT EXISTS idx_orders_online_draft
  ON "Order"("createdAt" DESC)
  WHERE "orderType" = 'ONLINE' AND "status" = 'DRAFT';

-- 5. WebsiteConfig singleton table
CREATE TABLE IF NOT EXISTS "WebsiteConfig" (
  "id" TEXT NOT NULL,
  "isPaused" BOOLEAN NOT NULL DEFAULT false,
  "flatDeliveryFee" DECIMAL(12, 2) NOT NULL DEFAULT 0.0,
  "couponsEnabled" BOOLEAN NOT NULL DEFAULT true,
  "cafePhone" TEXT,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "WebsiteConfig_pkey" PRIMARY KEY ("id")
);

