-- Sync Orders to Assignments Trigger
-- Purpose: automatically update rider_assignments status when orders status changes.
--
-- Backward compatible with legacy and current order statuses:
--   'Re Attempt' (legacy) = 'Undelivered' (current)  -> lock as reattempt
--   'Cancelled', 'In Transit'                         -> lock (unchanged)
--   'Delivered'                                       -> complete (unchanged)
-- Renaming a stored legacy value to its current name (e.g. 'Re Attempt' ->
-- 'Undelivered') is NOT treated as a status change, so converting existing
-- rows never locks assignments. Picked, Arrived, Arrived at Destination,
-- On Route, Return In-transit, Return To Shipper and Booked do not change
-- assignments here (same as their legacy equivalents before).
--
-- DEPLOY ORDER: apply this BEFORE nightly_rider_lock.sql and BEFORE the
-- app release that writes the new statuses.

BEGIN;

CREATE OR REPLACE FUNCTION sync_rider_assignment_on_order_change()
RETURNS TRIGGER AS $$
BEGIN
  -- 1. If Order becomes Delivered -> Mark Assignment Completed
  IF NEW.status = 'Delivered' AND (OLD.status IS NULL OR OLD.status != 'Delivered') THEN
    UPDATE rider_assignments
    SET 
      status = 'completed',
      updated_at = NOW(),
      completed_by_role = 'system' -- Indicates auto-sync
    WHERE order_id = NEW.id
      AND status != 'completed';
      
  -- 2. If Order becomes Cancelled/Undelivered (Re Attempt)/In Transit -> Mark Assignment Locked
  --    The legacy-to-current rename is compared by meaning, not by text.
  ELSIF NEW.status IN ('Cancelled', 'Re Attempt', 'Undelivered', 'In Transit')
    AND (OLD.status IS NULL OR
         (CASE WHEN lower(trim(OLD.status)) IN ('re attempt', 're-attempt', 'reattempt', 'undelivered')
               THEN 'undelivered' ELSE lower(trim(OLD.status)) END)
         IS DISTINCT FROM
         (CASE WHEN lower(trim(NEW.status)) IN ('re attempt', 're-attempt', 'reattempt', 'undelivered')
               THEN 'undelivered' ELSE lower(trim(NEW.status)) END)) THEN
    UPDATE rider_assignments
    SET 
      status = 'locked',
      updated_at = NOW(),
      status_locked_at = NOW(),
      status_locked_reason = COALESCE(NEW.reason, CASE 
        WHEN NEW.status = 'Cancelled' THEN 'Order Cancelled'
        WHEN NEW.status IN ('Re Attempt', 'Undelivered') THEN 'Order Marked for Reattempt'
        WHEN NEW.status = 'In Transit' THEN 'Order In Transit'
        ELSE 'Synced with Order Status'
      END)
    WHERE order_id = NEW.id
      AND status != 'locked';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create Trigger on Orders table
DROP TRIGGER IF EXISTS trigger_sync_rider_assignment ON orders;
CREATE TRIGGER trigger_sync_rider_assignment
  AFTER UPDATE OF status ON orders
  FOR EACH ROW
  EXECUTE FUNCTION sync_rider_assignment_on_order_change();

COMMIT;

DO $$
BEGIN
  RAISE NOTICE 'Created sync_rider_assignment_on_order_change trigger successfully';
END $$;
