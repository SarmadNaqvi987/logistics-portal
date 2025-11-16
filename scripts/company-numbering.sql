-- Ensure counters table exists and supports per-company sequences
create table if not exists public.counters (
  name text not null,
  company_id uuid,
  current_value bigint not null default 0,
  updated_at timestamptz not null default now(),
  constraint counters_unique_name_company unique (name, company_id)
);

-- Backfill structural pieces if the table already existed with older columns
alter table public.counters
  add column if not exists company_id uuid;

alter table public.counters
  add column if not exists current_value bigint not null default 0;

alter table public.counters
  add column if not exists updated_at timestamptz not null default now();

do $$
begin
  if not exists (
    select 1
    from information_schema.table_constraints
    where constraint_name = 'counters_unique_name_company'
      and table_schema = 'public'
      and table_name = 'counters'
  ) then
    alter table public.counters
      add constraint counters_unique_name_company unique (name, company_id);
  end if;
end;
$$;

-- Allow storing custom invoice/order prefixes on companies
alter table if exists public.companies
  add column if not exists invoice_prefix text;

alter table if exists public.companies
  add column if not exists order_prefix text;

alter table if exists public.invoices
  add column if not exists is_archived boolean not null default false;

alter table if exists public.invoices
  add column if not exists deleted_at timestamptz;

alter table if exists public.orders
  add column if not exists is_archived boolean not null default false;

alter table if exists public.orders
  add column if not exists deleted_at timestamptz;

-- Archive tables for soft-deleted records
create table if not exists public.archive_invoices (
  id uuid primary key,
  invoice_number text not null,
  created_by text not null,
  created_at timestamptz,
  total_shipments int,
  total_amount numeric,
  total_paid numeric,
  status text,
  company_id uuid,
  cheque_number text,
  cheque_date timestamptz,
  archived_at timestamptz not null default now()
);

create table if not exists public.archive_orders (
  id uuid primary key,
  invoice_id uuid,
  invoice_number text,
  order_id text,
  tracking_id text,
  consignee_name text,
  consignee_address text,
  consignee_phone text,
  consignee_city text,
  booking_date timestamptz,
  cod_amount numeric,
  total_weight numeric,
  status text,
  payment_status text,
  payment_id text,
  company_id uuid,
  deleted_at timestamptz,
  archived_at timestamptz not null default now()
);

create index if not exists idx_archive_invoices_archived_at on public.archive_invoices(archived_at);
create index if not exists idx_archive_orders_archived_at on public.archive_orders(archived_at);

create or replace function public.archive_invoice_data(target_invoice_id uuid)
returns void
language plpgsql
as $$
declare
  inv record;
  ord record;
begin
  if target_invoice_id is null then
    raise exception 'invoice_id required';
  end if;

  select * into inv from public.invoices where id = target_invoice_id;
  if not found then
    raise exception 'invoice not found';
  end if;

  insert into public.archive_invoices (
    id,
    invoice_number,
    created_by,
    created_at,
    total_shipments,
    total_amount,
    total_paid,
    status,
    company_id,
    cheque_number,
    cheque_date
  ) values (
    inv.id,
    inv.invoice_number,
    inv.created_by,
    inv.created_at,
    inv.total_shipments,
    inv.total_amount,
    inv.total_paid,
    inv.status,
    inv.company_id,
    inv.cheque_number,
    inv.cheque_date
  );

  for ord in select * from public.orders where invoice_id = target_invoice_id loop
    insert into public.archive_orders (
      id,
      invoice_id,
      invoice_number,
      order_id,
      tracking_id,
      consignee_name,
      consignee_address,
      consignee_phone,
      consignee_city,
      booking_date,
      cod_amount,
      total_weight,
      status,
      payment_status,
      payment_id,
      company_id,
      deleted_at
    ) values (
      ord.id,
      ord.invoice_id,
      ord.invoice_number,
      ord.order_id,
      ord.tracking_id,
      ord.consignee_name,
      ord.consignee_address,
      ord.consignee_phone,
      ord.consignee_city,
      ord.booking_date,
      ord.cod_amount,
      ord.total_weight,
      ord.status,
      ord.payment_status,
      ord.payment_id,
      ord.company_id,
      ord.created_at
    );
  end loop;

  delete from public.orders where invoice_id = target_invoice_id;
  delete from public.invoices where id = target_invoice_id;
end;
$$;

create or replace function public.restore_archived_invoice(archive_invoice_id uuid)
returns void
language plpgsql
as $$
declare
  archive_inv record;
  archive_ord record;
begin
  if archive_invoice_id is null then
    raise exception 'archive_invoice_id required';
  end if;

  select * into archive_inv from public.archive_invoices where id = archive_invoice_id;
  if not found then
    raise exception 'archived invoice not found';
  end if;

  insert into public.invoices (
    id,
    invoice_number,
    created_by,
    created_at,
    total_shipments,
    total_amount,
    total_paid,
    status,
    company_id,
    cheque_number,
    cheque_date
  )
  values (
    archive_inv.id,
    archive_inv.invoice_number,
    archive_inv.created_by,
    archive_inv.created_at,
    archive_inv.total_shipments,
    archive_inv.total_amount,
    archive_inv.total_paid,
    archive_inv.status,
    archive_inv.company_id,
    archive_inv.cheque_number,
    archive_inv.cheque_date
  );

  delete from public.archive_invoices where id = archive_invoice_id;

  for archive_ord in select * from public.archive_orders where invoice_id = archive_invoice_id loop
    insert into public.orders (
      id,
      invoice_id,
      invoice_number,
      order_id,
      tracking_id,
      consignee_name,
      consignee_address,
      consignee_phone,
      consignee_city,
      booking_date,
      cod_amount,
      total_weight,
      status,
      payment_status,
      payment_id,
      company_id
    )
    values (
      archive_ord.id,
      archive_ord.invoice_id,
      archive_ord.invoice_number,
      archive_ord.order_id,
      archive_ord.tracking_id,
      archive_ord.consignee_name,
      archive_ord.consignee_address,
      archive_ord.consignee_phone,
      archive_ord.consignee_city,
      archive_ord.booking_date,
      archive_ord.cod_amount,
      archive_ord.total_weight,
      archive_ord.status,
      archive_ord.payment_status,
      archive_ord.payment_id,
      archive_ord.company_id
    );
    delete from public.archive_orders where id = archive_ord.id;
  end loop;
end;
$$;

create or replace function public.cleanup_archives()
returns void
language plpgsql
as $$
begin
  delete from public.archive_orders where archived_at < now() - interval '30 days';
  delete from public.archive_invoices where archived_at < now() - interval '30 days';
end;
$$;
-- Track which users belong to which companies
create table if not exists public.user_companies (
  user_id uuid not null references public.users(id) on delete cascade,
  company_id uuid not null references public.companies(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint user_companies_pkey primary key (user_id, company_id)
);

-- Helper function to atomically fetch the next value for a counter (optionally scoped to a company)
create or replace function public.get_next_counter_value(counter_name text, counter_company_id uuid default null)
returns bigint
language plpgsql
as $$
declare
  next_value bigint;
begin
  update public.counters
     set current_value = current_value + 1,
         updated_at = now()
   where name = counter_name
     and (
       (counter_company_id is null and company_id is null) or
       (counter_company_id is not null and company_id = counter_company_id)
     )
  returning current_value into next_value;

  if not found then
    insert into public.counters (name, company_id, current_value)
    values (counter_name, counter_company_id, 1)
    returning current_value into next_value;
  end if;

  return next_value;
end;
$$;

-- Helper to derive a consistent company code from the company name
create or replace function public.company_code_from_name(company_name text)
returns text
language plpgsql
as $$
declare
  sanitized text := coalesce(trim(company_name), '');
  parts text[];
  prefix text := '';
begin
  if sanitized = '' then
    return 'GEN';
  end if;

  parts := regexp_split_to_array(sanitized, '\s+');

  if array_length(parts, 1) > 1 then
    prefix := (
      select string_agg(upper(left(part, 1)), '')
      from unnest(parts) as part
      where part <> ''
    );
  else
    prefix := upper(left(sanitized, 3));
  end if;

  if prefix = '' then
    prefix := upper(left(sanitized, 3));
  end if;

  if length(prefix) < 3 then
    prefix := rpad(prefix, 3, 'X');
  elsif length(prefix) > 5 then
    prefix := left(prefix, 5);
  end if;

  return prefix;
end;
$$;

-- Generate next invoice number per company (e.g. AJC-INV-000001)
create or replace function public.generate_company_invoice_number(
  company_id uuid,
  invoice_prefix text default null
)
returns text
language plpgsql
as $$
declare
  company_name text;
  prefix text;
  next_value bigint;
  sanitized_prefix text;
begin
  if company_id is null then
    raise exception 'company_id is required';
  end if;

  select name into company_name
  from public.companies
  where id = company_id;

  if company_name is null then
    raise exception 'company not found for id %', company_id;
  end if;

  sanitized_prefix := upper(regexp_replace(coalesce(trim(invoice_prefix), ''), '[^A-Za-z0-9-]', '', 'g'));
  if sanitized_prefix = '' then
    prefix := public.company_code_from_name(company_name);
  else
    prefix := sanitized_prefix;
  end if;

  next_value := public.get_next_counter_value('invoice_number', company_id);

  return format('%s-INV-%s', prefix, lpad(next_value::text, 6, '0'));
end;
$$;

-- Generate next order number per company (e.g. AJC-ORD-00001)
create or replace function public.generate_company_order_number(
  company_id uuid,
  order_prefix text default null
)
returns text
language plpgsql
as $$
declare
  company_name text;
  prefix text;
  next_value bigint;
  sanitized_prefix text;
begin
  if company_id is null then
    raise exception 'company_id is required';
  end if;

  select name into company_name
  from public.companies
  where id = company_id;

  if company_name is null then
    raise exception 'company not found for id %', company_id;
  end if;

  sanitized_prefix := upper(regexp_replace(coalesce(trim(order_prefix), ''), '[^A-Za-z0-9-]', '', 'g'));
  if sanitized_prefix = '' then
    prefix := public.company_code_from_name(company_name);
  else
    prefix := sanitized_prefix;
  end if;

  next_value := public.get_next_counter_value('order_number', company_id);

  return format('%s-ORD-%s', prefix, lpad(next_value::text, 5, '0'));
end;
$$;
