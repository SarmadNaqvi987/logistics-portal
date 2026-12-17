-- =====================================================================
-- update_summary_status_counts.sql  —  PROPOSED, NOT YET RUN
--
-- Updates the dashboard card counts in all 5 overloads of
--   public.get_summary_data(company_id text, timeframe text)
--   public.get_summary_data(timeframe text)
--   public.get_summary_data_by_date_range(company_id uuid, timestamptz, timestamptz)
--   public.get_summary_data_by_date_range(timestamptz, timestamptz)
--   public.get_summary_data_by_date_range(timestamp, timestamp)
-- for the Phase 4 order statuses.
--
-- The ONLY change in each function is the three status filters of the
-- order summary (3 lines per function, 15 lines in total):
--
--   key               before                    after (trimmed, inner whitespace
--                                               collapsed, case-insensitive)
--   inProgressOrders  status = 'In Transit'     booked, in process
--   returnOrders      status = 'Cancelled'      return to shipper, returned,
--                                               return in-transit
--   deliveredOrders   status = 'Delivered'      delivered
--
-- Undelivered / Re Attempt are NOT counted as returns. In Transit and
-- Cancelled are no longer counted on any card (see BEHAVIOUR CHANGES).
--
-- Unchanged, character for character: signatures, argument names, return
-- type, LANGUAGE, SECURITY DEFINER / search_path (present on 1-4, absent
-- on 5), company scoping, 'all' handling, timeframe and date-range logic,
-- invoice and amount calculations, JSON keys and order. CREATE OR REPLACE
-- keeps each function's owner and grants. Source copy:
-- logistics-portal-backups/2026-12-17/summary_functions_current.sql
--
-- BEHAVIOUR CHANGES (dashboard "Booked" / "Returns" / "Delivered" cards)
--   * Booked: previously counted 'In Transit' orders. Excel uploads still
--     default to 'In Transit', so uploaded orders stop counting here.
--   * Returns: previously counted 'Cancelled' orders; cancellations are no
--     longer counted on any card.
--   * Delivered: rows stored as e.g. 'delivered' or ' Delivered ' now count.
--
-- EXISTING CONCERNS — NOT changed by this script
--   * Overload 5 (timestamp without time zone) has no company filter and no
--     SECURITY DEFINER / search_path: it runs as the caller (RLS applies)
--     and uses the caller's search_path.
--   * Overload 5 uses created_at < end_date + 1 day; overloads 3 and 4 use
--     BETWEEN ... end_date + 1 day, which also includes exactly midnight.
--   * Overloads 1 and 3 are SECURITY DEFINER and accept any company_id
--     without checking it belongs to the caller; overload 1 also accepts
--     'all' (every company).
--   * The Data Summary page omits company_id when none is selected, so the
--     call matches overloads 4 and 5 by argument names; PostgREST may be
--     unable to choose between them.
--
-- PART A is read-only. PART B is one transaction ending in ROLLBACK
-- (dry run). Change it to COMMIT only after review.
--
-- DEPLOY ORDER: run this BEFORE secure_summary_company_access.sql. Never
-- re-run it afterwards: these definitions do not contain the access check,
-- so PART B aborts if that fix is already installed.
--
-- HOW TO RUN (Supabase SQL editor): run PART A on its own to see its
-- result. Then run PART B (from BEGIN to the end); "Success" with no error
-- means every check passed. The editor may not display NOTICE lines (the
-- before -> after card numbers); a failed check always shows as an ERROR.
-- To apply: replace the final line "ROLLBACK;" with "COMMIT;" and run
-- PART B once more.
-- =====================================================================


-- =====================================================================
-- PART A — READ-ONLY PREFLIGHT (run before and after; only has_new_rules
-- should change)
-- =====================================================================
SELECT p.oid::regprocedure                          AS signature,
       pg_get_function_result(p.oid)                AS returns,
       p.prosecdef                                  AS security_definer,
       p.proconfig                                  AS settings,
       pg_get_userbyid(p.proowner)                  AS owner,
       p.proacl                                     AS grants,
       pg_get_functiondef(p.oid) ~ 'return in-transit'
         AND pg_get_functiondef(p.oid) ~ 'in process' AS has_new_rules
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND p.proname IN ('get_summary_data', 'get_summary_data_by_date_range')
ORDER BY 1;


-- =====================================================================
-- PART B — MIGRATION (transaction, DRY RUN by default)
-- =====================================================================
BEGIN;

SET LOCAL lock_timeout = '10s';
SET LOCAL statement_timeout = '2min';

-- Guard: do not overwrite the company access fix with these definitions
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_proc p
             JOIN pg_namespace n ON n.oid = p.pronamespace
             WHERE n.nspname = 'public'
               AND p.proname IN ('get_summary_data', 'get_summary_data_by_date_range')
               AND pg_get_functiondef(p.oid) ~ 'Not authorized to view') THEN
    RAISE EXCEPTION 'secure_summary_company_access.sql is already applied; re-running this script would remove its access check';
  END IF;
END $$;

-- Function fingerprints before the change
CREATE TEMP TABLE _fn_before ON COMMIT DROP AS
SELECT p.oid::regprocedure::text AS signature,
       pg_get_function_result(p.oid) AS returns,
       p.prosecdef, p.proconfig, p.proowner, p.proacl, p.provolatile, p.proparallel
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND p.proname IN ('get_summary_data', 'get_summary_data_by_date_range');

-- Sample outputs before the change (all companies, so no logged-in user is needed)
CREATE TEMP TABLE _out_before ON COMMIT DROP AS
SELECT 'overload1_all_monthly' AS call,
       public.get_summary_data('all'::text, 'monthly'::text)::jsonb AS result
UNION ALL
SELECT 'overload5_all_time',
       public.get_summary_data_by_date_range('2000-01-01'::timestamp, (now() + interval '2 days')::timestamp)::jsonb;


-- 1) get_summary_data(company_id text, timeframe text)
CREATE OR REPLACE FUNCTION public.get_summary_data(company_id text, timeframe text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_company uuid;
  v_is_all boolean;
  start_date timestamp;
  total_invoices int;
  total_shipments int;
  _total_amount numeric;
  _total_paid numeric;
  pending_amount numeric;
  in_progress_orders int;
  return_orders int;
  delivered_orders int;
begin
  -- "all" ka matlab: saari companies
  v_is_all := (company_id is not null and lower(company_id) = 'all');

  if not v_is_all then
    -- Agar company_id diya hai to use lo, warna current user ki company
    if company_id is not null then
      v_company := company_id::uuid;
    else
      v_company := public.user_company_id();
    end if;

    if v_company is null then
      raise exception 'No company associated with current user';
    end if;
  end if;

  -- timeframe handle karo
  if timeframe = 'daily' then
    start_date := current_date;
  elsif timeframe = 'weekly' then
    start_date := current_date - interval '7 days';
  elsif timeframe = 'monthly' then
    start_date := date_trunc('month', current_date);
  else
    raise exception 'Invalid timeframe';
  end if;

  -- Invoice summary
  select
    count(*),
    coalesce(sum(i.total_amount), 0),
    coalesce(sum(i.total_paid), 0)
  into
    total_invoices, _total_amount, _total_paid
  from public.invoices i
  where
    (v_is_all or i.company_id = v_company)
    and i.created_at >= start_date;

  -- Order summary
  select
    count(*),
    count(*) filter (where lower(btrim(regexp_replace(o.status, '\s+', ' ', 'g'))) in ('booked', 'in process')),
    count(*) filter (where lower(btrim(regexp_replace(o.status, '\s+', ' ', 'g'))) in ('return to shipper', 'returned', 'return in-transit')),
    count(*) filter (where lower(btrim(regexp_replace(o.status, '\s+', ' ', 'g'))) = 'delivered')
  into
    total_shipments, in_progress_orders, return_orders, delivered_orders
  from public.orders o
  where
    (v_is_all or o.company_id = v_company)
    and o.created_at >= start_date;

  pending_amount := coalesce(_total_amount,0) - coalesce(_total_paid,0);

  return json_build_object(
    'totalInvoices',     coalesce(total_invoices,0),
    'totalShipments',    coalesce(total_shipments,0),
    'totalAmount',       coalesce(_total_amount,0),
    'totalPaid',         coalesce(_total_paid,0),
    'pendingAmount',     coalesce(pending_amount,0),
    'inProgressOrders',  coalesce(in_progress_orders,0),
    'returnOrders',      coalesce(return_orders,0),
    'deliveredOrders',   coalesce(delivered_orders,0)
  );
end;
$function$;


-- 2) get_summary_data(timeframe text)
CREATE OR REPLACE FUNCTION public.get_summary_data(timeframe text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_company           uuid := public.user_company_id();
  start_ts            timestamptz;
  total_invoices      int;
  total_shipments     int;
  _total_amount       numeric;
  _total_paid         numeric;
  pending_amount      numeric;
  in_progress_orders  int;
  return_orders       int;
  delivered_orders    int;
begin
  if v_company is null then
    raise exception 'No company associated with current user';
  end if;

  -- Determine start timestamp from timeframe
  case lower(coalesce(timeframe, ''))
    when 'daily'   then start_ts := date_trunc('day', now());
    when 'weekly'  then start_ts := now() - interval '7 days';
    when 'monthly' then start_ts := date_trunc('month', now());
    else raise exception 'Invalid timeframe (use daily | weekly | monthly)';
  end case;

  -- Invoices (scoped to company)
  select
    count(*),
    coalesce(sum(i.total_amount), 0),
    coalesce(sum(i.total_paid),   0)
  into
    total_invoices, _total_amount, _total_paid
  from public.invoices i
  where i.company_id = v_company
    and coalesce(i.created_at::timestamptz, '-infinity'::timestamptz) >= start_ts;

  -- Orders (scoped to company)
  select
    count(*),
    count(*) filter (where lower(btrim(regexp_replace(o.status, '\s+', ' ', 'g'))) in ('booked', 'in process')),
    count(*) filter (where lower(btrim(regexp_replace(o.status, '\s+', ' ', 'g'))) in ('return to shipper', 'returned', 'return in-transit')),
    count(*) filter (where lower(btrim(regexp_replace(o.status, '\s+', ' ', 'g'))) = 'delivered')
  into
    total_shipments, in_progress_orders, return_orders, delivered_orders
  from public.orders o
  where o.company_id = v_company
    and coalesce(o.created_at::timestamptz, '-infinity'::timestamptz) >= start_ts;

  pending_amount := coalesce(_total_amount,0) - coalesce(_total_paid,0);

  return json_build_object(
    'totalInvoices',     coalesce(total_invoices, 0),
    'totalShipments',    coalesce(total_shipments, 0),
    'totalAmount',       coalesce(_total_amount, 0),
    'totalPaid',         coalesce(_total_paid, 0),
    'pendingAmount',     coalesce(pending_amount, 0),
    'inProgressOrders',  coalesce(in_progress_orders, 0),
    'returnOrders',      coalesce(return_orders, 0),
    'deliveredOrders',   coalesce(delivered_orders, 0)
  );
end;
$function$;


-- 3) get_summary_data_by_date_range(company_id uuid, start_date timestamptz, end_date timestamptz)
CREATE OR REPLACE FUNCTION public.get_summary_data_by_date_range(company_id uuid, start_date timestamp with time zone, end_date timestamp with time zone)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_company           uuid := coalesce(company_id, public.user_company_id());
  total_invoices      int;
  total_shipments     int;
  _total_amount       numeric;
  _total_paid        numeric;
  pending_amount      numeric;
  in_progress_orders  int;
  return_orders       int;
  delivered_orders    int;
begin
  if v_company is null then
    raise exception 'No company associated with current user';
  end if;

  -- Invoice summary
  select
    count(*),
    coalesce(sum(i.total_amount), 0),
    coalesce(sum(i.total_paid), 0)
  into
    total_invoices, _total_amount, _total_paid
  from public.invoices i
  where i.company_id = v_company
    and coalesce(i.created_at::timestamptz, '-infinity'::timestamptz)
        between start_date and (end_date + interval '1 day');

  -- Order summary
  select
    count(*),
    count(*) filter (where lower(btrim(regexp_replace(o.status, '\s+', ' ', 'g'))) in ('booked', 'in process')),
    count(*) filter (where lower(btrim(regexp_replace(o.status, '\s+', ' ', 'g'))) in ('return to shipper', 'returned', 'return in-transit')),
    count(*) filter (where lower(btrim(regexp_replace(o.status, '\s+', ' ', 'g'))) = 'delivered')
  into
    total_shipments, in_progress_orders, return_orders, delivered_orders
  from public.orders o
  where o.company_id = v_company
    and coalesce(o.created_at::timestamptz, '-infinity'::timestamptz)
        between start_date and (end_date + interval '1 day');

  pending_amount := coalesce(_total_amount,0) - coalesce(_total_paid,0);

  return json_build_object(
    'totalInvoices',     coalesce(total_invoices, 0),
    'totalShipments',    coalesce(total_shipments, 0),
    'totalAmount',       coalesce(_total_amount, 0),
    'totalPaid',         coalesce(_total_paid, 0),
    'pendingAmount',     coalesce(pending_amount, 0),
    'inProgressOrders',  coalesce(in_progress_orders, 0),
    'returnOrders',      coalesce(return_orders, 0),
    'deliveredOrders',   coalesce(delivered_orders, 0)
  );
end;
$function$;


-- 4) get_summary_data_by_date_range(start_date timestamptz, end_date timestamptz)
CREATE OR REPLACE FUNCTION public.get_summary_data_by_date_range(start_date timestamp with time zone, end_date timestamp with time zone)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_company           uuid := public.user_company_id();
  total_invoices      int;
  total_shipments     int;
  _total_amount       numeric;
  _total_paid         numeric;
  pending_amount      numeric;
  in_progress_orders  int;
  return_orders       int;
  delivered_orders    int;
begin
  if v_company is null then
    raise exception 'No company associated with current user';
  end if;

  -- Invoice summary
  select
    count(*),
    coalesce(sum(i.total_amount), 0),
    coalesce(sum(i.total_paid), 0)
  into
    total_invoices, _total_amount, _total_paid
  from public.invoices i
  where i.company_id = v_company
    and coalesce(i.created_at::timestamptz, '-infinity'::timestamptz)
        between start_date and (end_date + interval '1 day');

  -- Order summary
  select
    count(*),
    count(*) filter (where lower(btrim(regexp_replace(o.status, '\s+', ' ', 'g'))) in ('booked', 'in process')),
    count(*) filter (where lower(btrim(regexp_replace(o.status, '\s+', ' ', 'g'))) in ('return to shipper', 'returned', 'return in-transit')),
    count(*) filter (where lower(btrim(regexp_replace(o.status, '\s+', ' ', 'g'))) = 'delivered')
  into
    total_shipments, in_progress_orders, return_orders, delivered_orders
  from public.orders o
  where o.company_id = v_company
    and coalesce(o.created_at::timestamptz, '-infinity'::timestamptz)
        between start_date and (end_date + interval '1 day');

  pending_amount := coalesce(_total_amount,0) - coalesce(_total_paid,0);

  return json_build_object(
    'totalInvoices',     coalesce(total_invoices, 0),
    'totalShipments',    coalesce(total_shipments, 0),
    'totalAmount',       coalesce(_total_amount, 0),
    'totalPaid',         coalesce(_total_paid, 0),
    'pendingAmount',     coalesce(pending_amount, 0),
    'inProgressOrders',  coalesce(in_progress_orders, 0),
    'returnOrders',      coalesce(return_orders, 0),
    'deliveredOrders',   coalesce(delivered_orders, 0)
  );
end;
$function$;


-- 5) get_summary_data_by_date_range(start_date timestamp, end_date timestamp)
CREATE OR REPLACE FUNCTION public.get_summary_data_by_date_range(start_date timestamp without time zone, end_date timestamp without time zone)
 RETURNS json
 LANGUAGE plpgsql
AS $function$declare
  total_invoices int;
  total_shipments int;
  _total_amount numeric;
  _total_paid numeric;
  pending_amount numeric;
  in_progress_orders int;
  return_orders int;
  delivered_orders int;
begin
  select count(*), coalesce(sum(total_amount), 0), coalesce(sum(total_paid), 0)
  into total_invoices, _total_amount, _total_paid
  from invoices
  where created_at >= start_date
  and created_at < end_date + interval '1 day';

  select count(*),
         count(*) filter (where lower(btrim(regexp_replace(status, '\s+', ' ', 'g'))) in ('booked', 'in process')),
         count(*) filter (where lower(btrim(regexp_replace(status, '\s+', ' ', 'g'))) in ('return to shipper', 'returned', 'return in-transit')),
         count(*) filter (where lower(btrim(regexp_replace(status, '\s+', ' ', 'g'))) = 'delivered')
  into total_shipments, in_progress_orders, return_orders, delivered_orders
  from orders
  where created_at >= start_date
  and created_at < end_date + interval '1 day';

  pending_amount := _total_amount - _total_paid;

  return json_build_object(
    'totalInvoices', total_invoices,
    'totalShipments', total_shipments,
    'totalAmount', _total_amount,
    'totalPaid', _total_paid,
    'pendingAmount', pending_amount,
    'inProgressOrders', in_progress_orders,
    'returnOrders', return_orders,
    'deliveredOrders', delivered_orders
  );
end;$function$;


-- Verification. Any failure aborts the transaction.
DO $$
DECLARE
  bad    text;
  n      int;
  b      jsonb;
  a      jsonb;
  exp1   jsonb;
  exp5   jsonb;
BEGIN
  -- 1. Same 5 overloads, same security settings, owner, grants and return type
  SELECT count(*) INTO n FROM _fn_before;
  IF n <> 5 THEN RAISE EXCEPTION 'Expected 5 overloads before the change, found %', n; END IF;

  SELECT string_agg(coalesce(b.signature, a.signature), '; ') INTO bad
  FROM _fn_before b
  FULL JOIN (
    SELECT p.oid::regprocedure::text AS signature,
           pg_get_function_result(p.oid) AS returns,
           p.prosecdef, p.proconfig, p.proowner, p.proacl, p.provolatile, p.proparallel
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname IN ('get_summary_data', 'get_summary_data_by_date_range')
  ) a USING (signature)
  WHERE (b.returns, b.prosecdef, b.proconfig, b.proowner, b.proacl, b.provolatile, b.proparallel)
        IS DISTINCT FROM
        (a.returns, a.prosecdef, a.proconfig, a.proowner, a.proacl, a.provolatile, a.proparallel);
  IF bad IS NOT NULL THEN RAISE EXCEPTION 'Function signature/security changed: %', bad; END IF;

  -- 2. Overload 5 keeps its existing configuration (no SECURITY DEFINER, no search_path)
  IF EXISTS (SELECT 1 FROM pg_proc
             WHERE oid = 'public.get_summary_data_by_date_range(timestamp without time zone, timestamp without time zone)'::regprocedure
               AND (prosecdef OR proconfig IS NOT NULL)) THEN
    RAISE EXCEPTION 'Overload 5 security configuration changed';
  END IF;

  -- 3. Every overload uses the new rules and none of the old filters
  SELECT string_agg(p.oid::regprocedure::text, '; ') INTO bad
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public'
    AND p.proname IN ('get_summary_data', 'get_summary_data_by_date_range')
    AND NOT (pg_get_functiondef(p.oid) ~ 'in \(''booked'', ''in process''\)'
         AND pg_get_functiondef(p.oid) ~ 'in \(''return to shipper'', ''returned'', ''return in-transit''\)'
         AND pg_get_functiondef(p.oid) ~ '= ''delivered'''
         AND pg_get_functiondef(p.oid) !~ 'status = ''(In Transit|Cancelled|Delivered)''');
  IF bad IS NOT NULL THEN RAISE EXCEPTION 'Status rules not applied in: %', bad; END IF;

  -- 4. Outputs: same JSON keys, unchanged invoice/amount/shipment figures,
  --    and card counts equal to an independent count of the new rules
  SELECT jsonb_build_object(
           'inProgressOrders', count(*) FILTER (WHERE k IN ('booked', 'in process')),
           'returnOrders',     count(*) FILTER (WHERE k IN ('return to shipper', 'returned', 'return in-transit')),
           'deliveredOrders',  count(*) FILTER (WHERE k = 'delivered'))
  INTO exp1
  FROM (SELECT lower(btrim(regexp_replace(status, '\s+', ' ', 'g'))) AS k
        FROM public.orders
        WHERE created_at >= date_trunc('month', current_date)) s;

  SELECT jsonb_build_object(
           'inProgressOrders', count(*) FILTER (WHERE k IN ('booked', 'in process')),
           'returnOrders',     count(*) FILTER (WHERE k IN ('return to shipper', 'returned', 'return in-transit')),
           'deliveredOrders',  count(*) FILTER (WHERE k = 'delivered'))
  INTO exp5
  FROM (SELECT lower(btrim(regexp_replace(status, '\s+', ' ', 'g'))) AS k
        FROM public.orders
        WHERE created_at >= '2000-01-01'::timestamp
          AND created_at < (now() + interval '2 days')::timestamp + interval '1 day') s;

  FOR bad, b, a IN
    SELECT o.call, o.result,
           CASE o.call
             WHEN 'overload1_all_monthly' THEN public.get_summary_data('all'::text, 'monthly'::text)::jsonb
             ELSE public.get_summary_data_by_date_range('2000-01-01'::timestamp, (now() + interval '2 days')::timestamp)::jsonb
           END
    FROM _out_before o
  LOOP
    IF (SELECT array_agg(k ORDER BY k) FROM jsonb_object_keys(b) k)
       IS DISTINCT FROM (SELECT array_agg(k ORDER BY k) FROM jsonb_object_keys(a) k) THEN
      RAISE EXCEPTION '%: JSON keys changed', bad;
    END IF;
    IF (b - 'inProgressOrders' - 'returnOrders' - 'deliveredOrders')
       IS DISTINCT FROM (a - 'inProgressOrders' - 'returnOrders' - 'deliveredOrders') THEN
      RAISE EXCEPTION '%: unrelated figures changed: before % after %', bad, b, a;
    END IF;
    IF jsonb_build_object('inProgressOrders', a->'inProgressOrders',
                          'returnOrders',     a->'returnOrders',
                          'deliveredOrders',  a->'deliveredOrders')
       IS DISTINCT FROM (CASE WHEN bad = 'overload1_all_monthly' THEN exp1 ELSE exp5 END) THEN
      RAISE EXCEPTION '%: card counts % do not match the new rules %', bad, a,
        CASE WHEN bad = 'overload1_all_monthly' THEN exp1 ELSE exp5 END;
    END IF;
    RAISE NOTICE '% cards  Booked % -> %, Returns % -> %, Delivered % -> %', bad,
      b->'inProgressOrders', a->'inProgressOrders',
      b->'returnOrders',     a->'returnOrders',
      b->'deliveredOrders',  a->'deliveredOrders';
  END LOOP;

  RAISE NOTICE 'Summary function update verified.';
END $$;

-- DRY RUN by default. Replace ROLLBACK with COMMIT only after review.
ROLLBACK;
