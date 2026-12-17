-- Function: lock rider assignments that missed the midnight cutoff (PKT)
-- Intended to be executed by Supabase cron or an external scheduler around 23:55 PKT daily.
-- This implementation locks riders at 11:55 PM to ensure all riders close before midnight.
--
-- Order status: writes 'Undelivered' (formerly 'Re Attempt'); treats both as
-- already-undelivered. Lock reason text is unchanged.
-- DEPLOY ORDER: apply AFTER sync_orders_to_assignments_trigger.sql (which
-- must recognise 'Undelivered') and together with the app release.
--
-- KNOWN PRE-EXISTING BUG (deliberately NOT fixed; also present in main @ 4308dee):
--   The final "update public.orders ... where o.id in (select order_id from overdue)"
--   is a separate statement, so the CTE "overdue" is out of scope there. Calling
--   lock_overdue_rider_assignments() fails with
--     ERROR: relation "overdue" does not exist
--   and the whole call rolls back (no assignments locked, no scan events, no
--   order updates). Creating the function succeeds; the error appears only
--   when it runs. Fixing it would make nightly auto-locking work for the first
--   time, which is a behaviour change, so that needs its own reviewed decision.

begin;

create or replace function public.lock_overdue_rider_assignments(target_date date default current_date)
returns void
language plpgsql
security definer
as $$
declare
  cutoff timestamptz;
begin
  -- Midnight in Pakistan (UTC+05:00) for the provided target_date.
  cutoff := (target_date + interval '1 day')::timestamptz - interval '5 hours';

  with overdue as (
    select ra.id,
           ra.rider_id,
          ra.order_id
    from public.rider_assignments ra
    where ra.scheduled_date = target_date
      and ra.status in ('queued', 'in_progress')
      and (ra.status_locked_at is null or ra.status_locked_at < cutoff)
  ), updates as (
    update public.rider_assignments ra
    set status = 'locked',
        status_locked_at = now(),
        status_locked_reason = 'Auto-reattempt (missed cutoff)',
        updated_at = now()
    where ra.id in (select id from overdue)
    returning ra.*
  )
  insert into public.rider_scan_events (
    id,
    assignment_id,
    rider_id,
    order_id,
    scanned_at,
    scan_type,
    status_after_scan,
    metadata,
    created_at
  )
  select
    gen_random_uuid(),
    u.id,
    u.rider_id,
    u.order_id,
    now(),
    'reattempt',
    'Undelivered',
    jsonb_build_object('source', 'nightly-lock'),
    now()
  from updates u;

  -- Optionally update order statuses to "Undelivered" (formerly "Re Attempt")
  update public.orders o
  set status = 'Undelivered',
      updated_at = now()
  where o.id in (select order_id from overdue)
    and o.status not in ('Re Attempt', 'Undelivered');
end;
$$;

commit;

-- Suggested cron (Supabase):
-- Runs at 11:55 PM PKT (18:55 UTC) to lock riders before midnight
-- select cron.schedule(
--   'lock-rider-assignments',
--   '55 18 * * *', -- runs at 23:55 PKT (18:55 UTC)
--   $$ select public.lock_overdue_rider_assignments(current_date); $$
-- );
