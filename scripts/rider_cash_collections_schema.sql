-- Rider Cash Collections System
-- Purpose: Track COD cash collections from riders by supervisors
-- Created: 2025-11-24

BEGIN;

-- Table: rider_cash_collections
-- Tracks daily cash collection records from riders
CREATE TABLE IF NOT EXISTS rider_cash_collections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  
  -- Rider and Date Info
  rider_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  collection_date DATE NOT NULL,
  
  -- Financial Summary
  total_orders INTEGER NOT NULL DEFAULT 0,
  delivered_orders INTEGER NOT NULL DEFAULT 0,
  total_cod_amount DECIMAL(10, 2) NOT NULL DEFAULT 0,
  amount_collected DECIMAL(10, 2) NOT NULL DEFAULT 0,
  
  -- Tracking Specifics
  cancelled_orders INTEGER NOT NULL DEFAULT 0,
  reattempted_orders INTEGER NOT NULL DEFAULT 0,
  
  -- Collection Status
  status VARCHAR(20) NOT NULL DEFAULT 'pending',
  
  -- Collection Details
  collected_by UUID REFERENCES users(id),
  collected_at TIMESTAMP WITH TIME ZONE,
  collection_notes TEXT,
  
  -- Metadata
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  -- Constraints
  UNIQUE(rider_id, collection_date, company_id),
  CHECK (status IN ('pending', 'collected', 'partial')),
  CHECK (amount_collected <= total_cod_amount),
  CHECK (amount_collected >= 0),
  CHECK (total_cod_amount >= 0)
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_rider_cash_collections_rider ON rider_cash_collections(rider_id);
CREATE INDEX IF NOT EXISTS idx_rider_cash_collections_date ON rider_cash_collections(collection_date);
CREATE INDEX IF NOT EXISTS idx_rider_cash_collections_status ON rider_cash_collections(status);
CREATE INDEX IF NOT EXISTS idx_rider_cash_collections_collected_by ON rider_cash_collections(collected_by);
CREATE INDEX IF NOT EXISTS idx_rider_cash_collections_company ON rider_cash_collections(company_id);

-- Comments
COMMENT ON TABLE rider_cash_collections IS 'Daily COD cash collection records from riders';
COMMENT ON COLUMN rider_cash_collections.status IS 'Collection status: pending, collected, partial';
COMMENT ON COLUMN rider_cash_collections.collected_by IS 'Supervisor who collected the cash';
COMMENT ON COLUMN rider_cash_collections.collected_at IS 'When the cash was collected';

-- Table: rider_cash_collection_items
-- Links individual rider assignments to collection records
CREATE TABLE IF NOT EXISTS rider_cash_collection_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  
  collection_id UUID NOT NULL REFERENCES rider_cash_collections(id) ON DELETE CASCADE,
  assignment_id UUID NOT NULL REFERENCES rider_assignments(id) ON DELETE CASCADE,
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  
  cod_amount DECIMAL(10, 2) NOT NULL DEFAULT 0,
  
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  UNIQUE(assignment_id)
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_cash_collection_items_collection ON rider_cash_collection_items(collection_id);
CREATE INDEX IF NOT EXISTS idx_cash_collection_items_assignment ON rider_cash_collection_items(assignment_id);
CREATE INDEX IF NOT EXISTS idx_cash_collection_items_order ON rider_cash_collection_items(order_id);

COMMENT ON TABLE rider_cash_collection_items IS 'Individual assignments linked to cash collection records';

-- Alter rider_assignments table to track who completed
ALTER TABLE rider_assignments
ADD COLUMN IF NOT EXISTS completed_by UUID REFERENCES users(id),
ADD COLUMN IF NOT EXISTS completed_by_role VARCHAR(20);

COMMENT ON COLUMN rider_assignments.completed_by IS 'User who marked this assignment as complete (rider or supervisor)';
COMMENT ON COLUMN rider_assignments.completed_by_role IS 'Role of the user who completed: rider, supervisor, admin';

-- Function to automatically update cash collection records
CREATE OR REPLACE FUNCTION update_cash_collection_on_assignment_complete()
RETURNS TRIGGER AS $$
DECLARE
  v_collection_id UUID;
  v_company_id UUID;
  v_cod_amount DECIMAL(10, 2);
  v_scan_type VARCHAR(50);
BEGIN
  -- Only process when status changes to 'completed' or 'locked'
  IF (NEW.status = 'completed' OR NEW.status = 'locked') AND (OLD.status IS NULL OR OLD.status != NEW.status) THEN
    
    -- Get company_id from the order
    SELECT company_id INTO v_company_id
    FROM orders
    WHERE id = NEW.order_id;
    
    -- Get COD amount from order
    WHERE id = NEW.order_id;

    -- Determine the type of event based on the last scan
    IF NEW.last_scan_event_id IS NOT NULL THEN
        SELECT scan_type INTO v_scan_type
        FROM rider_scan_events
        WHERE id = NEW.last_scan_event_id;
    ELSE
         -- Fallback
        IF NEW.status = 'completed' THEN
            v_scan_type := 'complete';
        ELSE
             v_scan_type := 'unknown';
        END IF;
    END IF;
    
    -- Insert or update cash collection record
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
      CASE WHEN v_scan_type = 'complete' THEN 1 ELSE 0 END,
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
      CASE WHEN v_scan_type = 'complete' THEN v_cod_amount ELSE 0 END
    )
    ON CONFLICT (assignment_id) DO NOTHING;
    
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger
DROP TRIGGER IF EXISTS trigger_update_cash_collection ON rider_assignments;
CREATE TRIGGER trigger_update_cash_collection
  AFTER UPDATE ON rider_assignments
  FOR EACH ROW
  EXECUTE FUNCTION update_cash_collection_on_assignment_complete();

COMMIT;

-- Success message
DO $$
BEGIN
  RAISE NOTICE 'Rider cash collections schema created successfully';
END $$;
