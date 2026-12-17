-- =====================================================================
-- convert_legacy_payment_status.sql  —  PROPOSED, NOT YET RUN
--
-- Converts legacy payment_status values to the two values the app now
-- writes:
--     Yes, Cash, Online       -> Received      (Yes = May 2025 values)
--     No, N/A, empty, other   -> Not Received
-- Same mapping as normalizePaymentStatus in lib/order-display.ts
-- (values compared trimmed and case-insensitive).
--
-- OPTIONAL: the app already displays legacy values correctly (it maps
-- them with normalizePaymentStatus), so this is a data tidy-up, not a
-- requirement for the UI. It IS required if any database function
-- compares payment_status to 'Cash'/'Online' (see PART A, query 3).
--
-- No schema change. Updates only the payment_status column of
-- public.orders and public.archive_orders. Does NOT fire
-- trigger_sync_rider_assignment (that trigger is AFTER UPDATE OF status).
--
-- update_invoice_paid_amount() is NOT modified. If its trigger fires on
-- these updates, its add/subtract branches cannot match (they test 'Yes' /
-- 'No', which are never written here), but its invoice status
-- recalculation would still run. PART B therefore aborts if any invoice's
-- total_paid or status changes, so invoice calculations are preserved.
--
-- PART A is read-only. PART B is a transaction that ends in ROLLBACK
-- (dry run); change it to COMMIT only after review.
-- =====================================================================


-- =====================================================================
-- PART A — READ-ONLY INSPECTION (run first, review every result)
-- =====================================================================

-- A1. Current values and how they will be mapped
SELECT 'orders' AS table_name, payment_status AS current_value,
       CASE WHEN lower(trim(payment_status)) IN ('received', 'yes', 'cash', 'online')
            THEN 'Received' ELSE 'Not Received' END AS new_value,
       count(*) AS rows
FROM public.orders
GROUP BY payment_status
UNION ALL
SELECT 'archive_orders', payment_status,
       CASE WHEN lower(trim(payment_status)) IN ('received', 'yes', 'cash', 'online')
            THEN 'Received' ELSE 'Not Received' END,
       count(*)
FROM public.archive_orders
GROUP BY payment_status
ORDER BY table_name, current_value;

-- A2. Triggers on orders / archive_orders (anything besides
--     trigger_sync_rider_assignment must be reviewed before PART B)
SELECT tgrelid::regclass AS table_name, tgname, pg_get_triggerdef(oid) AS definition
FROM pg_trigger
WHERE tgrelid IN ('public.orders'::regclass, 'public.archive_orders'::regclass)
  AND NOT tgisinternal;

-- A3. Database functions that reference payment_status or the legacy
--     values. Any function comparing to 'Cash' / 'Online' / 'N/A' / 'No'
--     must be updated (proposal to be reviewed separately) BEFORE or
--     together with PART B, or it will stop matching new rows.
SELECT p.proname AS function_name,
       (pg_get_functiondef(p.oid) ~* 'payment_status') AS mentions_payment_status,
       (pg_get_functiondef(p.oid) ~* '''(yes|cash|online|n/a|no)''') AS mentions_legacy_value
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND p.prokind = 'f'
  AND pg_get_functiondef(p.oid) ~* 'payment_status|''(yes|cash|online)'''
ORDER BY p.proname;

-- A4. Constraints on payment_status (a CHECK limited to the old values
--     would reject the new ones; none is expected)
SELECT conrelid::regclass AS table_name, conname, pg_get_constraintdef(oid) AS definition
FROM pg_constraint
WHERE conrelid IN ('public.orders'::regclass, 'public.archive_orders'::regclass)
  AND contype = 'c';


-- =====================================================================
-- PART B — CONVERSION (transaction, DRY RUN by default)
-- =====================================================================
BEGIN;

SET LOCAL lock_timeout = '10s';
SET LOCAL statement_timeout = '5min';

-- Totals before, used for verification
CREATE TEMP TABLE _pay_before ON COMMIT DROP AS
SELECT 'orders' AS table_name, count(*) AS total,
       count(*) FILTER (WHERE lower(trim(payment_status)) IN ('received', 'yes', 'cash', 'online')) AS received
FROM public.orders
UNION ALL
SELECT 'archive_orders', count(*),
       count(*) FILTER (WHERE lower(trim(payment_status)) IN ('received', 'yes', 'cash', 'online'))
FROM public.archive_orders;

-- Invoice snapshot: total_paid and status must be identical after the
-- conversion (guards against update_invoice_paid_amount side effects)
CREATE TEMP TABLE _invoice_before ON COMMIT DROP AS
SELECT id, total_paid, status FROM public.invoices;

-- Only rows whose value actually changes are updated
UPDATE public.orders
SET payment_status = CASE WHEN lower(trim(payment_status)) IN ('received', 'yes', 'cash', 'online')
                          THEN 'Received' ELSE 'Not Received' END
WHERE payment_status IS DISTINCT FROM
      CASE WHEN lower(trim(payment_status)) IN ('received', 'yes', 'cash', 'online')
           THEN 'Received' ELSE 'Not Received' END;

UPDATE public.archive_orders
SET payment_status = CASE WHEN lower(trim(payment_status)) IN ('received', 'yes', 'cash', 'online')
                          THEN 'Received' ELSE 'Not Received' END
WHERE payment_status IS DISTINCT FROM
      CASE WHEN lower(trim(payment_status)) IN ('received', 'yes', 'cash', 'online')
           THEN 'Received' ELSE 'Not Received' END;

-- Verification: only the two values remain, row counts and the number of
-- received payments are unchanged. Any failure aborts the transaction.
DO $$
DECLARE
  bad text;
BEGIN
  IF EXISTS (SELECT 1 FROM public.orders
             WHERE payment_status IS NULL OR payment_status NOT IN ('Received', 'Not Received'))
  OR EXISTS (SELECT 1 FROM public.archive_orders
             WHERE payment_status IS NULL OR payment_status NOT IN ('Received', 'Not Received')) THEN
    RAISE EXCEPTION 'Values other than Received / Not Received remain';
  END IF;

  SELECT string_agg(b.table_name || ': total ' || b.total || ' -> ' || a.total
                    || ', received ' || b.received || ' -> ' || a.received, '; ')
    INTO bad
  FROM _pay_before b
  JOIN (
    SELECT 'orders' AS table_name, count(*) AS total,
           count(*) FILTER (WHERE payment_status = 'Received') AS received
    FROM public.orders
    UNION ALL
    SELECT 'archive_orders', count(*), count(*) FILTER (WHERE payment_status = 'Received')
    FROM public.archive_orders
  ) a USING (table_name)
  WHERE a.total <> b.total OR a.received <> b.received;

  IF bad IS NOT NULL THEN
    RAISE EXCEPTION 'Counts changed unexpectedly: %', bad;
  END IF;

  -- Invoice totals and statuses must not change
  SELECT count(*) || ' invoice(s) changed, e.g. ' ||
         string_agg(i.id::text || ' total_paid ' || b.total_paid || ' -> ' || i.total_paid
                    || ', status ' || b.status || ' -> ' || i.status, '; ')
    INTO bad
  FROM _invoice_before b
  JOIN public.invoices i USING (id)
  WHERE i.total_paid IS DISTINCT FROM b.total_paid
     OR i.status IS DISTINCT FROM b.status
  HAVING count(*) > 0;

  IF bad IS NOT NULL THEN
    RAISE EXCEPTION 'Invoice totals/statuses would change: %. Review update_invoice_paid_amount trigger events before converting.', bad;
  END IF;

  RAISE NOTICE 'Payment status conversion verified.';
END $$;

-- Summary
SELECT 'orders' AS table_name, payment_status, count(*) FROM public.orders GROUP BY payment_status
UNION ALL
SELECT 'archive_orders', payment_status, count(*) FROM public.archive_orders GROUP BY payment_status
ORDER BY 1, 2;

-- DRY RUN by default. Replace ROLLBACK with COMMIT only after review.
ROLLBACK;
