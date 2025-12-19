-- Add tracking columns to rider_cash_collections
-- Purpose: Track cancelled and reattempted orders separately in the daily collection record.

BEGIN;

ALTER TABLE rider_cash_collections
ADD COLUMN IF NOT EXISTS cancelled_orders INTEGER NOT NULL DEFAULT 0,
ADD COLUMN IF NOT EXISTS reattempted_orders INTEGER NOT NULL DEFAULT 0;

COMMIT;

DO $$
BEGIN
  RAISE NOTICE 'Added cancelled_orders and reattempted_orders columns successfully';
END $$;
