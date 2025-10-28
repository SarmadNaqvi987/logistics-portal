-- Function: lock rider assignments that missed the midnight cutoff (PKT)
-- Intended to be executed by Supabase cron or an external scheduler around 00:15 PKT daily.
-- This implementation assumes orders marked as 'queued' or 'in_progress' should convert to 'locked'
-- and create a reattempt scan event for the following day.

begin;

create or replace function public.lock_overdue_rider_assignments(target_date date default (current_date - interval '1 day'))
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
    'Re Attempt',
    jsonb_build_object('source', 'nightly-lock'),
    now()
  from updates u;

  -- Optionally update order statuses to "Re Attempt"
  update public.orders o
  set status = 'Re Attempt',
      updated_at = now()
  where o.id in (select order_id from overdue)
    and o.status <> 'Re Attempt';
end;
$$;

commit;

-- Suggested cron (Supabase):
-- select cron.schedule(
--   'lock-rider-assignments',
--   '15 19 * * *', -- runs at 00:15 PKT (19:15 UTC previous day)
--   $$ select public.lock_overdue_rider_assignments(current_date - interval '1 day'); $$
-- );
