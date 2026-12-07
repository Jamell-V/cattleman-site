-- CATTLEMAN store database. Paste this whole file into Supabase > SQL Editor > New query > Run.
-- Safe to run more than once.

create table if not exists products (
  id         text primary key,
  data       jsonb not null,                 -- name, category, price, description, colours (with photos), sizes ...
  stock      jsonb not null default '{}',    -- { "colourIndex|size": quantity }
  genders    jsonb not null default '[]',    -- ["men","women","kids"]
  active     boolean not null default true,  -- false hides the product from the website
  sort       int not null default 0,
  updated_at timestamptz not null default now()
);

create table if not exists orders (
  id            uuid primary key default gen_random_uuid(),
  created_at    timestamptz not null default now(),
  status        text not null default 'pending' check (status in ('pending','confirmed','delivered','cancelled')),
  source        text not null default 'website' check (source in ('website','manual')),
  customer_name text default '',
  phone         text default '',
  address       text default '',
  delivery      text default '',
  delivery_fee  numeric not null default 0,
  subtotal      numeric not null default 0,
  total         numeric not null default 0,
  note          text default '',
  items         jsonb not null default '[]',  -- [{id,name,cat,colour,ci,size,qty,price}]
  stock_applied boolean not null default false
);
create index if not exists orders_created_idx on orders (created_at desc);

alter table products enable row level security;
alter table orders   enable row level security;

drop policy if exists "public reads active products" on products;
create policy "public reads active products" on products for select to anon using (active);
drop policy if exists "admin manages products" on products;
create policy "admin manages products" on products for all to authenticated using (true) with check (true);

drop policy if exists "admin manages orders" on orders;
create policy "admin manages orders" on orders for all to authenticated using (true) with check (true);
-- Visitors cannot read or write orders directly. They only call place_order() below.

-- Called by the website when a customer taps "Order on WhatsApp". Prices come from the products table, not the browser.
create or replace function place_order(payload jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  it jsonb; pr record; lines jsonb := '[]'; sub numeric := 0; fee numeric := 0; oid uuid; q int; ci int;
begin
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
  fee := case payload->>'delivery' when 'pickup' then 0 when 'lusaka' then (case when sub >= 2500 then 0 else 50 end) when 'nation' then 150 else 0 end;
  insert into orders (source, customer_name, phone, address, delivery, delivery_fee, subtotal, total, note, items)
  values ('website', left(coalesce(payload->>'name',''), 120), left(coalesce(payload->>'phone',''), 40), left(coalesce(payload->>'address',''), 300),
          coalesce(payload->>'delivery',''), fee, sub, sub + fee, left(coalesce(payload->>'note',''), 400), lines)
  returning id into oid;
  return oid;
end $$;
revoke all on function place_order(jsonb) from public;
grant execute on function place_order(jsonb) to anon, authenticated;

-- Admin only. Confirming or delivering takes stock off; cancelling puts it back.
create or replace function set_order_status(oid uuid, new_status text) returns void
language plpgsql security definer set search_path = public as $$
declare o orders; it jsonb; k text; cur int; st jsonb;
begin
  if auth.uid() is null then raise exception 'not allowed'; end if;
  if new_status not in ('pending','confirmed','delivered','cancelled') then raise exception 'bad status'; end if;
  select * into o from orders where id = oid for update;
  if not found then raise exception 'order not found'; end if;

  if new_status in ('confirmed','delivered') and not o.stock_applied then
    for it in select * from jsonb_array_elements(o.items) loop
      k := coalesce(it->>'ci','0') || '|' || coalesce(it->>'size','');
      select stock into st from products where id = it->>'id' for update;
      if st is not null and st ? k then
        cur := coalesce((st->>k)::int, 0);
        update products set stock = jsonb_set(stock, array[k], to_jsonb(greatest(0, cur - (it->>'qty')::int))), updated_at = now() where id = it->>'id';
      end if;
    end loop;
    update orders set stock_applied = true where id = oid;
  elsif new_status in ('pending','cancelled') and o.stock_applied then
    for it in select * from jsonb_array_elements(o.items) loop
      k := coalesce(it->>'ci','0') || '|' || coalesce(it->>'size','');
      select stock into st from products where id = it->>'id' for update;
      if st is not null and st ? k then
        cur := coalesce((st->>k)::int, 0);
        update products set stock = jsonb_set(stock, array[k], to_jsonb(cur + (it->>'qty')::int)), updated_at = now() where id = it->>'id';
      end if;
    end loop;
    update orders set stock_applied = false where id = oid;
  end if;
  update orders set status = new_status where id = oid;
end $$;
revoke all on function set_order_status(uuid, text) from public;
grant execute on function set_order_status(uuid, text) to authenticated;

-- Photo storage (public read, admin write)
insert into storage.buckets (id, name, public) values ('product-photos', 'product-photos', true) on conflict (id) do nothing;
drop policy if exists "photos public read" on storage.objects;
create policy "photos public read" on storage.objects for select to anon, authenticated using (bucket_id = 'product-photos');
drop policy if exists "photos admin write" on storage.objects;
create policy "photos admin write" on storage.objects for insert to authenticated with check (bucket_id = 'product-photos');
drop policy if exists "photos admin update" on storage.objects;
create policy "photos admin update" on storage.objects for update to authenticated using (bucket_id = 'product-photos');
drop policy if exists "photos admin delete" on storage.objects;
create policy "photos admin delete" on storage.objects for delete to authenticated using (bucket_id = 'product-photos');
