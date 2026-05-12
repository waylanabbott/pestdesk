-- Expand products table with compliance fields from FieldRoutes
alter table products add column if not exists manufacturer text;
alter table products add column if not exists sds_link text;
alter table products add column if not exists label_link text;
alter table products add column if not exists default_dilution_rate text;
alter table products add column if not exists application_method text;
alter table products add column if not exists concentrated_unit text;
alter table products add column if not exists diluted_unit text;

-- Expand visit_products with compliance fields for state audits
alter table visit_products add column if not exists application_method text;
alter table visit_products add column if not exists square_footage numeric(10,2);
alter table visit_products add column if not exists undiluted_amount numeric(10,4);
alter table visit_products add column if not exists unit text default 'oz';
alter table visit_products add column if not exists target_areas text[] default '{}';

-- Technician licensing
create table if not exists tech_licenses (
  id uuid primary key default gen_random_uuid(),
  company_id uuid references companies(id) on delete cascade not null,
  technician_name text not null,
  license_number text not null,
  license_type text not null,
  state text not null,
  issued_date date,
  expiration_date date,
  status text check (status in ('active', 'expired', 'pending')) default 'active',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

alter table tech_licenses enable row level security;

create policy "tech_licenses: select own" on tech_licenses
  for select using (company_id in (select id from companies where user_id = auth.uid()));
create policy "tech_licenses: insert own" on tech_licenses
  for insert with check (company_id in (select id from companies where user_id = auth.uid()));
create policy "tech_licenses: update own" on tech_licenses
  for update using (company_id in (select id from companies where user_id = auth.uid()));
create policy "tech_licenses: delete own" on tech_licenses
  for delete using (company_id in (select id from companies where user_id = auth.uid()));

-- Service-level policy for tech_licenses
create policy "tech_licenses: service select" on tech_licenses
  for select using (true);
create policy "tech_licenses: service insert" on tech_licenses
  for insert with check (true);
create policy "tech_licenses: service update" on tech_licenses
  for update using (true);
create policy "tech_licenses: service delete" on tech_licenses
  for delete using (true);
