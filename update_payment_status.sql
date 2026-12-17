-- Update payment_status to 'Received' for Delivered orders that have been collected
-- (previously 'Cash'; the app now writes only 'Received' / 'Not Received')
-- This query joins orders with rider_assignments and rider_cash_collections
-- to identify orders that are part of a 'collected' cash collection.

UPDATE orders
SET payment_status = 'Received',
    updated_at = NOW()
FROM rider_assignments ra
JOIN rider_cash_collections rcc 
    ON rcc.rider_id = ra.rider_id 
    AND rcc.collection_date = ra.scheduled_date
WHERE orders.id = ra.order_id
  AND orders.status = 'Delivered'
  AND ra.status = 'completed'
  AND rcc.status = 'collected'
  AND orders.payment_status IS DISTINCT FROM 'Received';
