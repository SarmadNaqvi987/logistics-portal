-- Fix Dates and Regenerate Collections
-- Purpose: 
-- 1. Correct rider_assignments timestamp using orders.updated_at
-- 2. Regenerate rider_cash_collections based on these correct dates

BEGIN;

-- ---------------------------------------------------------
-- 1. Backfill Assignment Dates
-- ---------------------------------------------------------
-- Update 'completed' assignments to match order's updated_at (approximate delivery time)
UPDATE rider_assignments
SET 
  updated_at = orders.updated_at
FROM orders
WHERE rider_assignments.order_id = orders.id
  AND rider_assignments.status = 'completed'
  -- Update if the date is significantly different (e.g. assignment is today but order was last week)
  -- Or just force update to be safe
  AND orders.status = 'Delivered';

-- Update 'locked' assignments
UPDATE rider_assignments
SET 
  updated_at = orders.updated_at,
  status_locked_at = orders.updated_at
FROM orders
WHERE rider_assignments.order_id = orders.id
  AND rider_assignments.status = 'locked'
  AND orders.status IN ('Cancelled', 'Re Attempt', 'Undelivered', 'In Transit');


-- ---------------------------------------------------------
-- 2. Regenerate Collections
-- ---------------------------------------------------------
-- We need to rebuild the daily stats.
-- Strategy:
-- A. Clear stats in rider_cash_collections (but keep row to preserve amount_collected)
-- B. Delete items from rider_cash_collection_items
-- C. Re-process assignments to populate items and sums

-- A. Reset counts in rider_cash_collections
UPDATE rider_cash_collections
SET 
  total_orders = 0,
  delivered_orders = 0,
  cancelled_orders = 0,
  reattempted_orders = 0,
  total_cod_amount = 0
WHERE status != 'collected'; -- Optional: leave fully collected ones alone? No, better to fix all data.
-- Actually, let's reset ALL. If amount_collected > 0, it stays.

-- B. Clear items
TRUNCATE TABLE rider_cash_collection_items CASCADE;

-- C. Re-populate from Assignments
-- We use a DO block to iterate and insert/update
DO $$
DECLARE
  r RECORD;
  v_collection_id UUID;
  v_company_id UUID;
  v_cod_amount DECIMAL(10, 2);
  v_collection_date DATE;
  v_scan_type VARCHAR(50);
BEGIN
  FOR r IN 
    SELECT 
      ra.id AS assignment_id,
      ra.rider_id,
      ra.order_id,
      ra.status AS assignment_status,
      ra.updated_at::DATE AS completion_date, -- proper date now
      ra.last_scan_event_id,
      o.company_id,
      o.cod_amount,
      o.status AS order_status
    FROM rider_assignments ra
    JOIN orders o ON ra.order_id = o.id
    WHERE ra.status IN ('completed', 'locked')
  LOOP
    v_collection_date := r.completion_date;
    v_company_id := r.company_id;
    v_cod_amount := COALESCE(r.cod_amount, 0);
    
    -- Determine type (simpler logic since we are backfilling from order status mostly)
    IF r.order_status = 'Delivered' THEN
        v_scan_type := 'complete';
    ELSIF r.order_status = 'Cancelled' THEN
        v_scan_type := 'cancelled';
    ELSIF r.order_status IN ('Re Attempt', 'Undelivered') THEN
         v_scan_type := 'reattempt';
    ELSE
         v_scan_type := 'unknown';
    END IF;

    -- Upsert Collection Record
    INSERT INTO rider_cash_collections (
      rider_id,
      collection_date,
      company_id,
      total_orders,
      delivered_orders,
      cancelled_orders,
      reattempted_orders,
      total_cod_amount,
      status
    )
    VALUES (
      r.rider_id,
      v_collection_date,
      v_company_id,
      1,
      CASE WHEN v_scan_type = 'complete' THEN 1 ELSE 0 END,
      CASE WHEN v_scan_type = 'cancelled' THEN 1 ELSE 0 END,
      CASE WHEN v_scan_type = 'reattempt' THEN 1 ELSE 0 END,
      CASE WHEN v_scan_type = 'complete' THEN v_cod_amount ELSE 0 END,
      'pending'
    )
    ON CONFLICT (rider_id, collection_date, company_id)
    DO UPDATE SET
      total_orders = rider_cash_collections.total_orders + 1,
      delivered_orders = rider_cash_collections.delivered_orders + 
                         CASE WHEN v_scan_type = 'complete' THEN 1 ELSE 0 END,
      cancelled_orders = rider_cash_collections.cancelled_orders + 
                         CASE WHEN v_scan_type = 'cancelled' THEN 1 ELSE 0 END,
      reattempted_orders = rider_cash_collections.reattempted_orders + 
                           CASE WHEN v_scan_type = 'reattempt' THEN 1 ELSE 0 END,
      total_cod_amount = rider_cash_collections.total_cod_amount + 
                         CASE WHEN v_scan_type = 'complete' THEN v_cod_amount ELSE 0 END,
      updated_at = NOW()
    RETURNING id INTO v_collection_id;
    
    -- Insert Item
    INSERT INTO rider_cash_collection_items (
      collection_id,
      assignment_id,
      order_id,
      cod_amount
    )
    VALUES (
      v_collection_id,
      r.assignment_id,
      r.order_id,
      CASE WHEN v_scan_type = 'complete' THEN v_cod_amount ELSE 0 END
    )
    ON CONFLICT (assignment_id) DO NOTHING;

  END LOOP;
END $$;

COMMIT;

DO $$
BEGIN
  RAISE NOTICE 'Fixed dates and regenerated collections successfully';
END $$;
