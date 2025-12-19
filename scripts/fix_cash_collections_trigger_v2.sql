-- Fix Cash Collection Trigger V2
-- Purpose: Update trigger to handle:
-- 1. Correct Date (CURRENT_DATE)
-- 2. Assignment status 'locked' (for cancelled/reattempt)
-- 3. Update specific counters based on scan type

BEGIN;

CREATE OR REPLACE FUNCTION update_cash_collection_on_assignment_complete()
RETURNS TRIGGER AS $$
DECLARE
  v_collection_id UUID;
  v_company_id UUID;
  v_cod_amount DECIMAL(10, 2);
  v_scan_type VARCHAR(50);
BEGIN
  -- Process when status changes to 'completed' OR 'locked'
  IF (NEW.status = 'completed' OR NEW.status = 'locked') AND (OLD.status IS NULL OR OLD.status != NEW.status) THEN
    
    -- Get company_id from the order
    SELECT company_id INTO v_company_id
    FROM orders
    WHERE id = NEW.order_id;
    
    -- Get COD amount from order (default to 0 if not found)
    SELECT COALESCE(cod_amount, 0) INTO v_cod_amount
    FROM orders
    WHERE id = NEW.order_id;

    -- Determine the type of event based on the last scan
    IF NEW.last_scan_event_id IS NOT NULL THEN
        SELECT scan_type INTO v_scan_type
        FROM rider_scan_events
        WHERE id = NEW.last_scan_event_id;
    ELSE
        -- Fallback if no specific scan event implies manual update or simple completion
        IF NEW.status = 'completed' THEN
            v_scan_type := 'complete';
        ELSIF NEW.status = 'locked' THEN
             IF NEW.status_locked_reason ILIKE '%Cancel%' THEN
                 v_scan_type := 'cancelled';
             ELSIF NEW.status_locked_reason ILIKE '%Re Attempt%' OR NEW.status_locked_reason ILIKE '%Re-Attempt%' THEN
                 v_scan_type := 'reattempt';
             ELSE
                 v_scan_type := 'unknown';
             END IF;
        ELSE
             v_scan_type := 'unknown';
        END IF;
    END IF;
    
    -- Insert or update cash collection record
    -- We use CURRENT_DATE to record it on the day it actually happened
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
      NEW.rider_id,
      CURRENT_DATE,
      v_company_id,
      1, -- Always increment total orders for any attempt
      CASE WHEN v_scan_type = 'complete' THEN 1 ELSE 0 END,
      CASE WHEN v_scan_type = 'cancelled' THEN 1 ELSE 0 END,
      CASE WHEN v_scan_type = 'reattempt' THEN 1 ELSE 0 END,
      CASE WHEN v_scan_type = 'complete' THEN v_cod_amount ELSE 0 END, -- Only add COD if delivered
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
    
    -- Add item to collection_items
    -- We want to track which orders made up this collection
    INSERT INTO rider_cash_collection_items (
      collection_id,
      assignment_id,
      order_id,
      cod_amount
    )
    VALUES (
      v_collection_id,
      NEW.id,
      NEW.order_id,
      CASE WHEN v_scan_type = 'complete' THEN v_cod_amount ELSE 0 END
    )
    ON CONFLICT (assignment_id) DO NOTHING;
    
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

COMMIT;

DO $$
BEGIN
  RAISE NOTICE 'Updated cash collection trigger logic successfully';
END $$;
