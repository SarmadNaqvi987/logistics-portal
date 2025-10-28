-- 0. ensure dependent policies are recreated after altering users.role
drop policy if exists "Admins can see all contact submissions" on public.contact_submissions;

-- 1. extend role handling to cover rider / supervisor / printer flows
alter table public.users
  alter column role type text; -- ensure new roles allowed if column was enum

alter table public.users
  drop constraint if exists users_role_check;

alter table public.users
  add constraint users_role_check
  check (role in ('super_admin', 'admin', 'supervisor', 'printer', 'rider', 'user', 'viewer'));

-- 2. rider profile data
create table public.rider_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  name text not null,
  phone text not null,
  cnic_address text not null,
  emergency_contact_name text not null,
  emergency_contact_relation text not null,
  emergency_contact_phone text not null,
  cnic_number text not null,
  date_of_birth date not null,
  driving_license_number text,
  bike_registration_number text not null,
  declaration_confirmed boolean not null default false,
  status text not null default 'Pending',
  submitted_at timestamptz not null default now(),
  approved_at timestamptz,
  approved_by uuid references public.users(id),
  rejection_reason text,
  unique (user_id)
);

-- 3. assignment tracking
create table public.rider_assignments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  rider_id uuid not null references public.users(id) on delete cascade,
  scheduled_date date not null,
  sequence int not null,
  status text not null default 'queued',
  status_locked_at timestamptz,
  status_locked_reason text,
  last_scan_event_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- optional uniqueness per day/sequence
create unique index rider_assignments_unique_daily
  on public.rider_assignments (rider_id, scheduled_date, sequence);

-- 4. scan events
create table public.rider_scan_events (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references public.rider_assignments(id) on delete cascade,
  rider_id uuid not null references public.users(id) on delete cascade,
  order_id uuid not null references public.orders(id) on delete cascade,
  scanned_at timestamptz not null,
  scan_type text not null check (scan_type in ('initial','progress','complete','reattempt')),
  status_after_scan text not null,
  metadata jsonb,
  created_at timestamptz not null default now()
);

alter table public.rider_assignments
  add constraint rider_assignments_last_scan_event_id_fkey
  foreign key (last_scan_event_id) references public.rider_scan_events(id);

-- 5. helpful indexes
create index rider_profiles_status_idx on public.rider_profiles(status);
create index rider_assignments_order_idx on public.rider_assignments(order_id);
create index rider_scan_events_order_idx on public.rider_scan_events(order_id);

-- 6. RLS policies (outline)
-- enable row level security and restrict by role where needed
alter table public.rider_profiles enable row level security;
alter table public.rider_assignments enable row level security;
alter table public.rider_scan_events enable row level security;

-- sample policies (adjust to your auth helpers)
create policy "riders can view own profile"
  on public.rider_profiles
  for select using (auth.uid() = user_id);

create policy "supervisors manage profiles"
  on public.rider_profiles
  using (auth.role() in ('supervisor','admin','super_admin'));

create policy "printers can view assignments"
  on public.rider_assignments
  for select using (auth.role() in ('printer','supervisor','admin','super_admin'));

create policy "printers can view scan history"
  on public.rider_scan_events
  for select using (auth.role() in ('printer','supervisor','admin','super_admin'));

-- Add analogous insert/update policies for assignments and scan events.

-- reinstate contact submissions policy
create policy "Admins can see all contact submissions"
  on public.contact_submissions
  for select using (auth.role() in ('admin','super_admin'));
