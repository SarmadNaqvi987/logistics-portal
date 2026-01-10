-- Sync Orders to Assignments Trigger
-- Purpose: automatically update rider_assignments status when orders status changes.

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
      
  -- 2. If Order becomes Cancelled/Re Attempt/In Transit -> Mark Assignment Locked
  ELSIF NEW.status IN ('Cancelled', 'Re Attempt', 'In Transit') AND (OLD.status IS NULL OR OLD.status != NEW.status) THEN
    UPDATE rider_assignments
    SET 
      status = 'locked',
      updated_at = NOW(),
      status_locked_at = NOW(),
      status_locked_reason = COALESCE(NEW.reason, CASE 
        WHEN NEW.status = 'Cancelled' THEN 'Order Cancelled'
        WHEN NEW.status = 'Re Attempt' THEN 'Order Marked for Reattempt'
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
