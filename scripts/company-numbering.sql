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
create or replace function public.generate_company_invoice_number(company_id uuid)
returns text
language plpgsql
as $$
declare
  company_name text;
  prefix text;
  next_value bigint;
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

  prefix := public.company_code_from_name(company_name);
  next_value := public.get_next_counter_value('invoice_number', company_id);

  return format('%s-INV-%s', prefix, lpad(next_value::text, 6, '0'));
end;
$$;

-- Generate next order number per company (e.g. AJC-ORD-00001)
create or replace function public.generate_company_order_number(company_id uuid)
returns text
language plpgsql
as $$
declare
  company_name text;
  prefix text;
  next_value bigint;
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

  prefix := public.company_code_from_name(company_name);
  next_value := public.get_next_counter_value('order_number', company_id);

  return format('%s-ORD-%s', prefix, lpad(next_value::text, 5, '0'));
end;
$$;
