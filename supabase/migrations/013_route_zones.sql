-- Route zones: zip code groups that get serviced on specific days
create table route_zones (
  id uuid primary key default gen_random_uuid(),
  company_id uuid references companies(id) on delete cascade not null,
  name text not null,
  zip_codes text[] not null default '{}',
  schedule_days int[] not null default '{}',
  week_type text check (week_type in ('every', 'odd', 'even')) default 'every',
  created_at timestamptz default now()
);

create index idx_route_zones_company on route_zones(company_id);

alter table route_zones enable row level security;
create policy "route_zones: select own" on route_zones for select using (company_id in (select id from companies where user_id = auth.uid()));
create policy "route_zones: insert own" on route_zones for insert with check (company_id in (select id from companies where user_id = auth.uid()));
create policy "route_zones: update own" on route_zones for update using (company_id in (select id from companies where user_id = auth.uid()));
create policy "route_zones: delete own" on route_zones for delete using (company_id in (select id from companies where user_id = auth.uid()));

-- Service hours + appointment window config on companies
alter table companies add column if not exists service_start_time text default '08:00';
alter table companies add column if not exists service_end_time text default '17:00';
alter table companies add column if not exists appointment_window_minutes int default 120;
