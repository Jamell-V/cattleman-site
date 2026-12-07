-- Permissions (fixes "permission denied") and website settings
grant usage on schema public to anon, authenticated;
grant select on table public.products to anon;
grant select, insert, update, delete on table public.products to authenticated;
grant select, insert, update, delete on table public.orders to authenticated;

create table if not exists settings (
  key text primary key,
  value jsonb not null default '{}',
  updated_at timestamptz not null default now()
);
alter table settings enable row level security;
drop policy if exists "public reads settings" on settings;
create policy "public reads settings" on settings for select to anon, authenticated using (true);
drop policy if exists "admin manages settings" on settings;
create policy "admin manages settings" on settings for all to authenticated using (true) with check (true);
grant select on table public.settings to anon;
grant select, insert, update, delete on table public.settings to authenticated;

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
      'qty', q, 'price', (pr.data->>'price')::numeric);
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
