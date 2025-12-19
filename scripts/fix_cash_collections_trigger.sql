-- Fix Cash Collection Trigger Date
-- Purpose: Update the trigger to use CURRENT_DATE (curent processing date) instead of scheduled_date
-- This ensures that if a rider delivers a package today that was scheduled for yesterday,
-- it is recorded in today's cash collection.

BEGIN;

CREATE OR REPLACE FUNCTION update_cash_collection_on_assignment_complete()
RETURNS TRIGGER AS $$
DECLARE
  v_collection_id UUID;
  v_company_id UUID;
  v_cod_amount DECIMAL(10, 2);
BEGIN
  -- Only process when status changes to 'completed'
  IF NEW.status = 'completed' AND (OLD.status IS NULL OR OLD.status != 'completed') THEN
    
    -- Get company_id from the order
    SELECT company_id INTO v_company_id
    FROM orders
    WHERE id = NEW.order_id;
    
    -- Get COD amount from order
    SELECT COALESCE(cod_amount, 0) INTO v_cod_amount
    FROM orders
    WHERE id = NEW.order_id;
    
    -- Insert or update cash collection record
    -- CHANGED: assignments to CURRENT_DATE instead of NEW.scheduled_date
    INSERT INTO rider_cash_collections (
      rider_id,
      collection_date,
      company_id,
      total_orders,
      delivered_orders,
      total_cod_amount,
      status
    )
    VALUES (
      NEW.rider_id,
      CURRENT_DATE, 
      v_company_id,
      1,
      1,
      v_cod_amount,
      'pending'
    )
    ON CONFLICT (rider_id, collection_date, company_id)
    DO UPDATE SET
      total_orders = rider_cash_collections.total_orders + 1,
      delivered_orders = rider_cash_collections.delivered_orders + 1,
      total_cod_amount = rider_cash_collections.total_cod_amount + v_cod_amount,
      updated_at = NOW()
    RETURNING id INTO v_collection_id;
    
    -- Add item to collection_items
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
      v_cod_amount
    )
    ON CONFLICT (assignment_id) DO NOTHING;
    
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

COMMIT;

DO $$
BEGIN
  RAISE NOTICE 'Fixed rider cash collection trigger successfully';
END $$;
