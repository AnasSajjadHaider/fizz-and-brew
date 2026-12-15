-- Non-destructive migration: add isActive flag to ModifierGroup and Modifier
-- Used so modifiers with past OrderItemModifier history are archived instead of breaking receipts/reports
ALTER TABLE "ModifierGroup"
  ADD COLUMN IF NOT EXISTS "isActive" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "Modifier"
  ADD COLUMN IF NOT EXISTS "isActive" BOOLEAN NOT NULL DEFAULT true;

