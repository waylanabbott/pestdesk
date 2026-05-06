-- Fix: allow authenticated users to insert their own company row during signup
-- The existing "for all using" policy doesn't cover INSERT (needs WITH CHECK)
drop policy if exists "companies: own rows only" on companies;

create policy "companies: select own" on companies for select using (user_id = auth.uid());
create policy "companies: insert own" on companies for insert with check (user_id = auth.uid());
create policy "companies: update own" on companies for update using (user_id = auth.uid());
create policy "companies: delete own" on companies for delete using (user_id = auth.uid());
