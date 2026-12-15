-- Non-destructive migration: add per-category tax toggle (defaults to true so existing categories stay taxable)
ALTER TABLE "Category"
  ADD COLUMN IF NOT EXISTS "isTaxable" BOOLEAN NOT NULL DEFAULT true;

