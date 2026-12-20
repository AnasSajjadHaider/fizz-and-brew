-- Non-destructive migration for Dine-In packaging/cup exclusion on RecipeItem
ALTER TABLE "RecipeItem" ADD COLUMN IF NOT EXISTS "skipOnDineIn" BOOLEAN NOT NULL DEFAULT false;

