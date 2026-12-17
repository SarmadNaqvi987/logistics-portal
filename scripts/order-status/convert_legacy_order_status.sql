-- =====================================================================
-- convert_legacy_order_status.sql  —  PROPOSED, NOT YET RUN
--
-- Converts legacy order status values to the current names:
--     In Process                       -> Booked
--     Out for Delivery                 -> On Route
--     Re Attempt (Re-Attempt, ReAttempt) -> Undelivered
--     Returned                         -> Return To Shipper
-- Legacy names are matched trimmed and case-insensitive. Current names and
-- unknown values are left exactly as stored (re-casing a current name could
-- fire the sync trigger's Delivered branch). Same legacy mapping as
-- normalizeOrderStatus in lib/order-display.ts.
--
-- OPTIONAL: the app already displays and handles legacy values. Run this
-- only AFTER the updated scripts/sync_orders_to_assignments_trigger.sql is
-- applied (it treats these renames as "no change").
--
-- Updates only orders.status and archive_orders.status. No schema change.
-- PART B aborts if any rider assignment, cash collection or invoice changes
-- as a side effect of triggers on orders.
--
-- PART A is read-only. PART B is a transaction that ends in ROLLBACK
-- (dry run); change it to COMMIT only after review.
-- =====================================================================


-- =====================================================================
-- PART A — READ-ONLY INSPECTION
-- =====================================================================

-- A1. Current values and their mapping
SELECT 'orders' AS table_name, coalesce(status, '(null)') AS current_value,
       CASE lower(trim(status))
         WHEN 'in process'       THEN 'Booked'
         WHEN 'out for delivery' THEN 'On Route'
         WHEN 're attempt'       THEN 'Undelivered'
         WHEN 're-attempt'       THEN 'Undelivered'
         WHEN 'reattempt'        THEN 'Undelivered'
         WHEN 'returned'         THEN 'Return To Shipper'
         ELSE status END AS new_value,
       count(*) AS rows
FROM public.orders GROUP BY status
UNION ALL
SELECT 'archive_orders', coalesce(status, '(null)'),
       CASE lower(trim(status))
         WHEN 'in process'       THEN 'Booked'
         WHEN 'out for delivery' THEN 'On Route'
         WHEN 're attempt'       THEN 'Undelivered'
         WHEN 're-attempt'       THEN 'Undelivered'
         WHEN 'reattempt'        THEN 'Undelivered'
         WHEN 'returned'         THEN 'Return To Shipper'
         ELSE status END,
       count(*)
FROM public.archive_orders GROUP BY status
ORDER BY 1, 2;

-- A2. Triggers on orders (confirm the updated sync trigger is installed:
--     its definition must contain 'Undelivered')
SELECT t.tgname, pg_get_triggerdef(t.oid) AS trigger_definition,
       (pg_get_functiondef(t.tgfoid) ~ 'Undelivered') AS function_knows_undelivered
FROM pg_trigger t
WHERE t.tgrelid = 'public.orders'::regclass AND NOT t.tgisinternal;

-- A3. Database functions that compare to legacy status names (e.g. the
--     dashboard summary functions). These need a separate reviewed update.
SELECT p.proname AS function_name
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND p.prokind = 'f'
  AND pg_get_functiondef(p.oid) ~* '''(in process|out for delivery|re attempt|re-attempt|returned)'''
ORDER BY 1;


-- =====================================================================
-- PART B — CONVERSION (transaction, DRY RUN by default)
-- =====================================================================
BEGIN;

SET LOCAL lock_timeout = '10s';
SET LOCAL statement_timeout = '5min';

-- Snapshots used by the side-effect guards
CREATE TEMP TABLE _ra_before ON COMMIT DROP AS
SELECT id, status, status_locked_reason, status_locked_at FROM public.rider_assignments;
CREATE TEMP TABLE _rcc_before ON COMMIT DROP AS
SELECT id, total_orders, delivered_orders, cancelled_orders, reattempted_orders, total_cod_amount
FROM public.rider_cash_collections;
CREATE TEMP TABLE _inv_before ON COMMIT DROP AS
SELECT id, total_paid, status FROM public.invoices;
CREATE TEMP TABLE _status_before ON COMMIT DROP AS
SELECT 'orders' AS table_name, count(*) AS total FROM public.orders
UNION ALL SELECT 'archive_orders', count(*) FROM public.archive_orders;

-- Legacy mapping (rows whose value is not listed are left unchanged)
CREATE TEMP TABLE _status_map (old_key text PRIMARY KEY, new_value text NOT NULL) ON COMMIT DROP;
INSERT INTO _status_map VALUES
  ('in process', 'Booked'),
  ('out for delivery', 'On Route'),
  ('re attempt', 'Undelivered'),
  ('re-attempt', 'Undelivered'),
  ('reattempt', 'Undelivered'),
  ('returned', 'Return To Shipper');

UPDATE public.orders o
SET status = m.new_value
FROM _status_map m
WHERE m.old_key = lower(trim(o.status))
  AND o.status IS DISTINCT FROM m.new_value;

UPDATE public.archive_orders a
SET status = m.new_value
FROM _status_map m
WHERE m.old_key = lower(trim(a.status))
  AND a.status IS DISTINCT FROM m.new_value;

-- Verification. Any failure aborts the transaction.
DO $$
DECLARE
  bad text;
BEGIN
  -- no legacy names left (any letter case)
  IF EXISTS (SELECT 1 FROM public.orders o JOIN _status_map m ON m.old_key = lower(trim(o.status)))
  OR EXISTS (SELECT 1 FROM public.archive_orders a JOIN _status_map m ON m.old_key = lower(trim(a.status))) THEN
    RAISE EXCEPTION 'Legacy status values remain';
  END IF;

  -- row counts unchanged
  SELECT string_agg(b.table_name, ', ') INTO bad
  FROM _status_before b
  JOIN (SELECT 'orders' AS table_name, count(*) AS total FROM public.orders
        UNION ALL SELECT 'archive_orders', count(*) FROM public.archive_orders) a USING (table_name)
  WHERE a.total <> b.total;
  IF bad IS NOT NULL THEN RAISE EXCEPTION 'Row counts changed: %', bad; END IF;

  -- rider assignments untouched (sync trigger must treat renames as no change)
  SELECT count(*) || ' assignment(s)' INTO bad
  FROM _ra_before b JOIN public.rider_assignments r USING (id)
  WHERE (r.status, r.status_locked_reason, r.status_locked_at)
        IS DISTINCT FROM (b.status, b.status_locked_reason, b.status_locked_at)
  HAVING count(*) > 0;
  IF bad IS NOT NULL THEN
    RAISE EXCEPTION 'Rider assignments would change: %. Check the sync trigger (query A2) before converting.', bad;
  END IF;

  -- cash collections untouched
  SELECT count(*) || ' collection(s)' INTO bad
  FROM _rcc_before b JOIN public.rider_cash_collections c USING (id)
  WHERE (c.total_orders, c.delivered_orders, c.cancelled_orders, c.reattempted_orders, c.total_cod_amount)
        IS DISTINCT FROM (b.total_orders, b.delivered_orders, b.cancelled_orders, b.reattempted_orders, b.total_cod_amount)
  HAVING count(*) > 0;
  IF bad IS NOT NULL THEN RAISE EXCEPTION 'Cash collections would change: %', bad; END IF;

  -- invoices untouched (update_invoice_paid_amount may recalculate status)
  SELECT count(*) || ' invoice(s)' INTO bad
  FROM _inv_before b JOIN public.invoices i USING (id)
  WHERE (i.total_paid, i.status) IS DISTINCT FROM (b.total_paid, b.status)
  HAVING count(*) > 0;
  IF bad IS NOT NULL THEN RAISE EXCEPTION 'Invoices would change: %', bad; END IF;

  RAISE NOTICE 'Order status conversion verified.';
END $$;

-- Summary
SELECT 'orders' AS table_name, status, count(*) FROM public.orders GROUP BY status
UNION ALL
SELECT 'archive_orders', status, count(*) FROM public.archive_orders GROUP BY status
ORDER BY 1, 2;

-- DRY RUN by default. Replace ROLLBACK with COMMIT only after review.
ROLLBACK;
