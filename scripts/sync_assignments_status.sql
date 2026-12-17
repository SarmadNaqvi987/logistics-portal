-- Sync Rider Assignments Status based on Order Status
-- Purpose: 
-- 1. Mark assignment 'completed' if Order is 'Delivered'
-- 2. Mark assignment 'locked' if Order is 'Cancelled', 'Undelivered' / legacy 'Re Attempt', or 'In Transit'

BEGIN;

-- 1. Sync Delivered -> Completed
UPDATE rider_assignments
SET 
  status = 'completed',
  updated_at = NOW(),
  -- Ideally set completed_by to rider_id if not set, but we leave it as is for bulk sync
  completed_by_role = COALESCE(completed_by_role, 'system')
FROM orders
WHERE rider_assignments.order_id = orders.id
  AND orders.status = 'Delivered'
  AND rider_assignments.status != 'completed';

-- 2. Sync Cancelled/Re Attempt/In Transit -> Locked
UPDATE rider_assignments
SET 
  status = 'locked',
  updated_at = NOW(),
  status_locked_at = NOW(),
  status_locked_reason = CASE 
    WHEN orders.status = 'Cancelled' THEN 'Order Cancelled'
    WHEN orders.status IN ('Re Attempt', 'Undelivered') THEN 'Order Marked for Reattempt'
    WHEN orders.status = 'In Transit' THEN 'Order In Transit'
    ELSE 'Synced with Order Status'
  END
FROM orders
WHERE rider_assignments.order_id = orders.id
  AND orders.status IN ('Cancelled', 'Re Attempt', 'Undelivered', 'In Transit')
  AND rider_assignments.status != 'locked';

COMMIT;

DO $$
BEGIN
  RAISE NOTICE 'Synced rider assignments with order statuses successfully';
END $$;
