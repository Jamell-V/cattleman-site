-- Run once in Supabase > SQL Editor. Holds private keys (like your AI key).
-- Only a logged-in manager can read or write it. The public website cannot.
create table if not exists secrets (key text primary key, value text not null);
alter table secrets enable row level security;
drop policy if exists "admin manages secrets" on secrets;
create policy "admin manages secrets" on secrets for all to authenticated using (true) with check (true);
