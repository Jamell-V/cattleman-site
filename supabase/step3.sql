-- STEP 3: expenses, suppliers, customers, bills, quotes, stock batches, payments, pre-orders
alter table orders add column if not exists pay jsonb;

create table if not exists records (
  id uuid primary key default gen_random_uuid(),
  kind text not null,
  data jsonb not null default '{}',
  created_at timestamptz not null default now()
);
alter table records enable row level security;
drop policy if exists "admin manages records" on records;
create policy "admin manages records" on records for all to authenticated using (true) with check (true);
grant select, insert, update, delete on table public.records to authenticated;

create or replace function place_order(payload jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  it jsonb; pr record; lines jsonb := '[]'; sub numeric := 0; fee numeric := 0; oid uuid; q int; ci int;
  cfg jsonb; free_over numeric; fee_l numeric; fee_n numeric;
begin
  select value into cfg from settings where key = 'site';
  free_over := coalesce((cfg->>'freeOver')::numeric, 2500);
  fee_l := coalesce((cfg->>'feeLusaka')::numeric, 50);
  fee_n := coalesce((cfg->>'feeNation')::numeric, 150);
  if jsonb_typeof(payload->'items') <> 'array' or jsonb_array_length(payload->'items') = 0 or jsonb_array_length(payload->'items') > 30 then
    raise exception 'no items';
  end if;
  for it in select * from jsonb_array_elements(payload->'items') loop
    select * into pr from products where id = it->>'id' and active;
    if not found then continue; end if;
    q := greatest(1, least(10, coalesce((it->>'qty')::int, 1)));
    ci := coalesce((it->>'ci')::int, 0);
    lines := lines || jsonb_build_object(
      'id', pr.id, 'name', pr.data->>'n', 'cat', pr.data->>'cat', 'ci', ci,
      'colour', coalesce(pr.data->'col'->ci->>'n', ''), 'size', coalesce(it->>'size', ''),
      'qty', q, 'price', (pr.data->>'price')::numeric,
      'pre', coalesce((pr.data->>'preorder') in ('true','1'), false), 'eta', coalesce(pr.data->>'eta', ''));
    sub := sub + q * (pr.data->>'price')::numeric;
  end loop;
  if jsonb_array_length(lines) = 0 then raise exception 'no valid items'; end if;
  fee := case payload->>'delivery' when 'pickup' then 0 when 'lusaka' then (case when sub >= free_over then 0 else fee_l end) when 'nation' then fee_n else 0 end;
  insert into orders (source, customer_name, phone, address, delivery, delivery_fee, subtotal, total, note, items)
  values ('website', left(coalesce(payload->>'name',''), 120), left(coalesce(payload->>'phone',''), 40), left(coalesce(payload->>'address',''), 300),
          coalesce(payload->>'delivery',''), fee, sub, sub + fee, left(coalesce(payload->>'note',''), 400), lines)
  returning id into oid;
  return oid;
end $$;
revoke all on function place_order(jsonb) from public;
grant execute on function place_order(jsonb) to anon, authenticated;
