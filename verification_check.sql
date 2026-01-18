SELECT 
  o.id as order_id,
  o.tracking_id,
  o.status as order_status,
  o.cod_amount,
  ra.rider_id,
  u.name as rider_name,
  rcc.status as collection_status,
  rcc.collection_date
FROM orders o
JOIN rider_assignments ra ON o.id = ra.order_id
JOIN rider_cash_collections rcc ON ra.rider_id = rcc.rider_id AND ra.scheduled_date = rcc.collection_date
JOIN users u ON ra.rider_id = u.id
WHERE 
  ra.status = 'completed'
  AND rcc.status IN ('collected', 'partial')
ORDER BY rcc.collection_date DESC, o.status;
