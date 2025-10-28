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

-- Generate next invoice number per company (e.g. AJC-000001)
create or replace function public.generate_company_invoice_number(company_id uuid)
returns text
language plpgsql
as $$
declare
  company_name text;
  prefix text;
  counter_key text;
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
  counter_key := format('invoice:%s', company_id);
  next_value := public.get_next_counter_value(counter_key);

  return format('%s-%06d', prefix, next_value);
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
  counter_key text;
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
  counter_key := format('order:%s', company_id);
  next_value := public.get_next_counter_value(counter_key);

  return format('%s-ORD-%05d', prefix, next_value);
end;
$$;
