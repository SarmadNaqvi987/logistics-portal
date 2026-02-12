-- Fix Cash Collections Statistics and Disable Buggy Trigger
-- This script:
-- 1. Disables the problematic trigger that causes constraint violations
-- 2. Recalculates and fixes all existing corrupted records

BEGIN;

-- Step 1: Disable the buggy trigger
DROP TRIGGER IF EXISTS trigger_update_cash_collection ON rider_assignments;

-- Step 2: Recalculate and fix all existing rider_cash_collections records
-- This updates each collection with correct statistics from rider_assignments

WITH assignment_stats AS (
    SELECT 
        ra.rider_id,
        ra.scheduled_date,
        COUNT(*) as total_orders,
        COUNT(*) FILTER (WHERE ra.status = 'completed') as delivered_orders,
        COUNT(*) FILTER (
            WHERE ra.status = 'locked' 
            AND (
                LOWER(ra.status_locked_reason) LIKE '%cancel%' OR
                LOWER(ra.status_locked_reason) LIKE '%refused%' OR
                LOWER(ra.status_locked_reason) LIKE '%wrong%' OR
                LOWER(ra.status_locked_reason) LIKE '%fake%' OR
                LOWER(ra.status_locked_reason) LIKE '%return%' OR
                LOWER(ra.status_locked_reason) LIKE '%damage%' OR
                LOWER(ra.status_locked_reason) LIKE '%duplicate%'
            )
        ) as cancelled_orders,
        COUNT(*) FILTER (
            WHERE ra.status = 'locked' 
            AND NOT (
                LOWER(ra.status_locked_reason) LIKE '%cancel%' OR
                LOWER(ra.status_locked_reason) LIKE '%refused%' OR
                LOWER(ra.status_locked_reason) LIKE '%wrong%' OR
                LOWER(ra.status_locked_reason) LIKE '%fake%' OR
                LOWER(ra.status_locked_reason) LIKE '%return%' OR
                LOWER(ra.status_locked_reason) LIKE '%damage%' OR
                LOWER(ra.status_locked_reason) LIKE '%duplicate%'
            )
        ) as reattempted_orders,
        COALESCE(SUM(o.cod_amount) FILTER (WHERE ra.status = 'completed'), 0) as total_cod_amount
    FROM rider_assignments ra
    LEFT JOIN orders o ON ra.order_id = o.id
    WHERE ra.status IN ('completed', 'locked')
    GROUP BY ra.rider_id, ra.scheduled_date
)
UPDATE rider_cash_collections rcc
SET 
    total_orders = COALESCE(stats.total_orders, 0),
    delivered_orders = COALESCE(stats.delivered_orders, 0),
    cancelled_orders = COALESCE(stats.cancelled_orders, 0),
    reattempted_orders = COALESCE(stats.reattempted_orders, 0),
    total_cod_amount = COALESCE(stats.total_cod_amount, 0),
    updated_at = NOW()
FROM assignment_stats stats
WHERE rcc.rider_id = stats.rider_id 
  AND rcc.collection_date = stats.scheduled_date;

COMMIT;

-- Verification: Check for any remaining constraint violations
DO $$
DECLARE
    violation_count INTEGER;
BEGIN
    SELECT COUNT(*) INTO violation_count
    FROM rider_cash_collections
    WHERE delivered_orders > total_orders
       OR cancelled_orders > total_orders
       OR reattempted_orders > total_orders
       OR amount_collected > total_cod_amount;
    
    IF violation_count > 0 THEN
        RAISE WARNING 'Found % records with constraint violations after fix', violation_count;
    ELSE
        RAISE NOTICE 'All rider_cash_collections records have been fixed successfully';
    END IF;
END $$;
