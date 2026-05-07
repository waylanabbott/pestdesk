-- Fix RLS: "for all using" only covers SELECT/UPDATE/DELETE, not INSERT.
-- INSERT requires "with check". Split into separate policies for each table.

-- Services
drop policy if exists "services: own company only" on services;
create policy "services: select own" on services for select using (company_id in (select id from companies where user_id = auth.uid()));
create policy "services: insert own" on services for insert with check (company_id in (select id from companies where user_id = auth.uid()));
create policy "services: update own" on services for update using (company_id in (select id from companies where user_id = auth.uid()));
create policy "services: delete own" on services for delete using (company_id in (select id from companies where user_id = auth.uid()));

-- Leads
drop policy if exists "leads: own company only" on leads;
create policy "leads: select own" on leads for select using (company_id in (select id from companies where user_id = auth.uid()));
create policy "leads: insert own" on leads for insert with check (company_id in (select id from companies where user_id = auth.uid()));
create policy "leads: update own" on leads for update using (company_id in (select id from companies where user_id = auth.uid()));
create policy "leads: delete own" on leads for delete using (company_id in (select id from companies where user_id = auth.uid()));

-- Messages
drop policy if exists "messages: own company only" on messages;
create policy "messages: select own" on messages for select using (company_id in (select id from companies where user_id = auth.uid()));
create policy "messages: insert own" on messages for insert with check (company_id in (select id from companies where user_id = auth.uid()));
create policy "messages: update own" on messages for update using (company_id in (select id from companies where user_id = auth.uid()));
create policy "messages: delete own" on messages for delete using (company_id in (select id from companies where user_id = auth.uid()));

-- Appointments
drop policy if exists "appointments: own company only" on appointments;
create policy "appointments: select own" on appointments for select using (company_id in (select id from companies where user_id = auth.uid()));
create policy "appointments: insert own" on appointments for insert with check (company_id in (select id from companies where user_id = auth.uid()));
create policy "appointments: update own" on appointments for update using (company_id in (select id from companies where user_id = auth.uid()));
create policy "appointments: delete own" on appointments for delete using (company_id in (select id from companies where user_id = auth.uid()));
