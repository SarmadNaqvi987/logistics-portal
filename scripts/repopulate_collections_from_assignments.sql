-- Repopulate Cash Collections from Assignments
-- Purpose: Insert missing collection records based on rider_assignments, 
-- ensuring collection_date matches assignment updated_at.

BEGIN;

DO $$
BEGIN
  -- 1. Insert/Update Collections
  -- Aggregate data from rider_assignments + orders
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
  SELECT
    ra.rider_id,
    ra.updated_at::DATE, -- Key Requirement: Use assignment updated_at
    o.company_id,
    COUNT(ra.id), -- total orders
    COUNT(CASE WHEN ra.status = 'completed' THEN 1 END), -- delivered
    COUNT(CASE WHEN ra.status = 'locked' AND ra.status_locked_reason ILIKE '%Cancel%' THEN 1 END), -- cancelled
    COUNT(CASE WHEN ra.status = 'locked' AND (ra.status_locked_reason ILIKE '%Re Attempt%' OR ra.status_locked_reason ILIKE '%Re-Attempt%') THEN 1 END), -- reattempted
    SUM(CASE WHEN ra.status = 'completed' THEN o.cod_amount ELSE 0 END), -- total cod
    'pending'
  FROM rider_assignments ra
  JOIN orders o ON ra.order_id = o.id
  WHERE ra.status IN ('completed', 'locked')
  GROUP BY ra.rider_id, ra.updated_at::DATE, o.company_id
  ON CONFLICT (rider_id, collection_date, company_id)
  DO UPDATE SET
    total_orders = EXCLUDED.total_orders,
    delivered_orders = EXCLUDED.delivered_orders,
    cancelled_orders = EXCLUDED.cancelled_orders,
    reattempted_orders = EXCLUDED.reattempted_orders,
    total_cod_amount = EXCLUDED.total_cod_amount,
    updated_at = NOW();

  -- 2. Insert Items
  -- Link assignments to the collections
  INSERT INTO rider_cash_collection_items (collection_id, assignment_id, order_id, cod_amount)
  SELECT
    rcc.id,
    ra.id,
    ra.order_id,
    CASE WHEN o.status = 'Delivered' THEN o.cod_amount ELSE 0 END
  FROM rider_assignments ra
  JOIN orders o ON ra.order_id = o.id
  JOIN rider_cash_collections rcc ON 
    rcc.rider_id = ra.rider_id AND 
    rcc.collection_date = ra.updated_at::DATE AND 
    rcc.company_id = o.company_id
  WHERE ra.status IN ('completed', 'locked')
  ON CONFLICT (assignment_id) DO NOTHING;
  
  RAISE NOTICE 'Repopulated collections successfully';
END $$;

COMMIT;
