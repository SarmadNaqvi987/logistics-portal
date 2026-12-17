-- =====================================================================
-- secure_summary_company_access.sql  —  PROPOSED, NOT YET RUN
--
-- Security fix for the two SECURITY DEFINER summary functions that accept
-- a company_id from the caller without checking it:
--   public.get_summary_data(company_id text, timeframe text)            [overload 1]
--   public.get_summary_data_by_date_range(company_id uuid, timestamptz,
--                                         timestamptz)                  [overload 3]
-- Previously any signed-in user could pass another company's id (or 'all'
-- to overload 1) and read that company's totals.
--
-- New rule, applied only when company_id is passed:
--   * allowed for super admins (public.users.role = 'super_admin'),
--     the service role, and direct postgres sessions (SQL editor);
--   * otherwise only a company the caller belongs to: public.users.company_id
--     or a public.user_companies row (the same sources the app uses for the
--     company selector);
--   * 'all' (overload 1) is super-admin / service-role only;
--   * denied calls raise SQLSTATE 42501 (insufficient_privilege).
-- Calls without company_id still use public.user_company_id() exactly as
-- before. Nothing else changes: signatures, SECURITY DEFINER, search_path,
-- owner, grants, timeframe/date logic, status rules and JSON keys.
-- Overloads 2, 4 and 5 are not touched.
--
-- DEPLOY ORDER: run AFTER update_summary_status_counts.sql (these
-- definitions include its status rules; PART B aborts if it is missing).
--
-- PART B is one transaction ending in ROLLBACK (dry run). If at least one
-- regular user and one super admin exist, it impersonates them to test
-- allowed and denied calls. Change ROLLBACK to COMMIT only after review.
--
-- HOW TO RUN (Supabase SQL editor): run the whole file; "Success" with no
-- error means every check passed. The editor may not display NOTICE lines
-- (which tests ran or were skipped); a failed check always shows as an
-- ERROR. To apply: replace the final line "ROLLBACK;" with "COMMIT;" and
-- run it once more.
-- =====================================================================

BEGIN;

SET LOCAL lock_timeout = '10s';
SET LOCAL statement_timeout = '2min';

-- Precondition: the dashboard status migration is already applied
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM unnest(ARRAY[
      'public.get_summary_data(text, text)'::regprocedure,
      'public.get_summary_data_by_date_range(uuid, timestamp with time zone, timestamp with time zone)'::regprocedure]) f(oid)
    WHERE pg_get_functiondef(f.oid) !~ 'return in-transit') THEN
    RAISE EXCEPTION 'Run update_summary_status_counts.sql first';
  END IF;
END $$;

-- Function fingerprints before the change
CREATE TEMP TABLE _sec_before ON COMMIT DROP AS
SELECT p.oid::regprocedure::text AS signature, pg_get_function_result(p.oid) AS returns,
       p.prosecdef, p.proconfig, p.proowner, p.proacl, p.provolatile, p.proparallel
FROM pg_proc p
WHERE p.oid IN ('public.get_summary_data(text, text)'::regprocedure,
                'public.get_summary_data_by_date_range(uuid, timestamp with time zone, timestamp with time zone)'::regprocedure);


-- [overload 1]
CREATE OR REPLACE FUNCTION public.get_summary_data(company_id text, timeframe text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_company uuid;
  v_is_all boolean;
  v_privileged boolean;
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

  -- Access check: super admins, the service role and direct postgres
  -- sessions may read any company; everyone else only their own companies.
  v_privileged := exists (select 1 from public.users u
                          where u.id = auth.uid() and u.role = 'super_admin')
                  or coalesce(auth.jwt() ->> 'role', '') = 'service_role'
                  or (auth.uid() is null and session_user = 'postgres');

  if v_is_all and not v_privileged then
    raise exception 'Not authorized to view all companies'
      using errcode = '42501';
  end if;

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

    if company_id is not null and not v_privileged
       and not exists (select 1 from public.users u
                       where u.id = auth.uid() and u.company_id = v_company)
       and not exists (select 1 from public.user_companies uc
                       where uc.user_id = auth.uid() and uc.company_id = v_company) then
      raise exception 'Not authorized to view this company''s summary'
        using errcode = '42501';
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


-- [overload 3]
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
  v_privileged        boolean;
begin
  if v_company is null then
    raise exception 'No company associated with current user';
  end if;

  -- Access check: super admins, the service role and direct postgres
  -- sessions may read any company; everyone else only their own companies.
  v_privileged := exists (select 1 from public.users u
                          where u.id = auth.uid() and u.role = 'super_admin')
                  or coalesce(auth.jwt() ->> 'role', '') = 'service_role'
                  or (auth.uid() is null and session_user = 'postgres');

  if company_id is not null and not v_privileged
     and not exists (select 1 from public.users u
                     where u.id = auth.uid() and u.company_id = v_company)
     and not exists (select 1 from public.user_companies uc
                     where uc.user_id = auth.uid() and uc.company_id = v_company) then
    raise exception 'Not authorized to view this company''s summary'
      using errcode = '42501';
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


-- Verification. Any failure aborts the transaction.
DO $$
DECLARE
  bad        text;
  v_regular  uuid;   -- a regular (non-super-admin) user
  v_own      uuid;   -- that user's primary company
  v_other    uuid;   -- a company that user does not belong to
  v_super    uuid;   -- a super admin
  denied     boolean;
BEGIN
  -- 1. Security settings, owner, grants and return type unchanged
  SELECT string_agg(b.signature, '; ') INTO bad
  FROM _sec_before b
  JOIN (SELECT p.oid::regprocedure::text AS signature, pg_get_function_result(p.oid) AS returns,
               p.prosecdef, p.proconfig, p.proowner, p.proacl, p.provolatile, p.proparallel
        FROM pg_proc p) a USING (signature)
  WHERE (b.returns, b.prosecdef, b.proconfig, b.proowner, b.proacl, b.provolatile, b.proparallel)
        IS DISTINCT FROM (a.returns, a.prosecdef, a.proconfig, a.proowner, a.proacl, a.provolatile, a.proparallel);
  IF bad IS NOT NULL OR (SELECT count(*) FROM _sec_before) <> 2 THEN
    RAISE EXCEPTION 'Function signature/security changed: %', coalesce(bad, 'overload missing');
  END IF;

  -- 2. Both functions contain the access check and still the status rules
  IF EXISTS (
    SELECT 1 FROM unnest(ARRAY[
      'public.get_summary_data(text, text)'::regprocedure,
      'public.get_summary_data_by_date_range(uuid, timestamp with time zone, timestamp with time zone)'::regprocedure]) f(oid)
    WHERE pg_get_functiondef(f.oid) !~ 'Not authorized to view this company'
       OR pg_get_functiondef(f.oid) !~ 'return in-transit') THEN
    RAISE EXCEPTION 'Access check or status rules missing';
  END IF;

  -- 3. Impersonation tests (skipped when suitable users do not exist)
  SELECT u.id, u.company_id INTO v_regular, v_own
  FROM public.users u
  WHERE u.role <> 'super_admin' AND u.company_id IS NOT NULL
  ORDER BY u.created_at LIMIT 1;

  SELECT c.id INTO v_other
  FROM public.companies c
  WHERE c.id IS DISTINCT FROM v_own
    AND NOT EXISTS (SELECT 1 FROM public.user_companies uc
                    WHERE uc.user_id = v_regular AND uc.company_id = c.id)
  LIMIT 1;

  SELECT u.id INTO v_super FROM public.users u WHERE u.role = 'super_admin' LIMIT 1;

  IF v_regular IS NULL OR v_other IS NULL THEN
    RAISE NOTICE 'Regular-user tests skipped (no regular user with a company, or no second company)';
  ELSE
    PERFORM set_config('request.jwt.claims',
      json_build_object('sub', v_regular, 'role', 'authenticated')::text, true);
    PERFORM set_config('request.jwt.claim.sub', v_regular::text, true);

    -- own company: allowed
    PERFORM public.get_summary_data(v_own::text, 'monthly'::text);
    PERFORM public.get_summary_data_by_date_range(v_own, now() - interval '30 days', now());

    -- other company / all: denied
    denied := false;
    BEGIN PERFORM public.get_summary_data(v_other::text, 'monthly'::text);
    EXCEPTION WHEN insufficient_privilege THEN denied := true; END;
    IF NOT denied THEN RAISE EXCEPTION 'Regular user could read another company (overload 1)'; END IF;

    denied := false;
    BEGIN PERFORM public.get_summary_data('all'::text, 'monthly'::text);
    EXCEPTION WHEN insufficient_privilege THEN denied := true; END;
    IF NOT denied THEN RAISE EXCEPTION 'Regular user could read all companies (overload 1)'; END IF;

    denied := false;
    BEGIN PERFORM public.get_summary_data_by_date_range(v_other, now() - interval '30 days', now());
    EXCEPTION WHEN insufficient_privilege THEN denied := true; END;
    IF NOT denied THEN RAISE EXCEPTION 'Regular user could read another company (overload 3)'; END IF;

    RAISE NOTICE 'Regular user: own company allowed; other company and ''all'' denied.';
  END IF;

  IF v_super IS NULL THEN
    RAISE NOTICE 'Super admin tests skipped (no super admin user)';
  ELSE
    PERFORM set_config('request.jwt.claims',
      json_build_object('sub', v_super, 'role', 'authenticated')::text, true);
    PERFORM set_config('request.jwt.claim.sub', v_super::text, true);

    PERFORM public.get_summary_data('all'::text, 'monthly'::text);
    IF v_other IS NOT NULL THEN
      PERFORM public.get_summary_data(v_other::text, 'monthly'::text);
      PERFORM public.get_summary_data_by_date_range(v_other, now() - interval '30 days', now());
    END IF;
    RAISE NOTICE 'Super admin: ''all'' and any company allowed.';
  END IF;

  -- stop impersonating
  PERFORM set_config('request.jwt.claims', '', true);
  PERFORM set_config('request.jwt.claim.sub', '', true);

  RAISE NOTICE 'Summary access fix verified.';
END $$;

-- DRY RUN by default. Replace ROLLBACK with COMMIT only after review.
ROLLBACK;
