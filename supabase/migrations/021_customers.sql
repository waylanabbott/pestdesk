-- Core customer record
create table customers (
  id uuid primary key default gen_random_uuid(),
  company_id uuid references companies(id) on delete cascade not null,
  first_name text not null,
  last_name text not null,
  email text,
  phone text,
  address_line1 text not null,
  address_city text not null,
  address_state text not null,
  address_zip text not null,
  lat numeric(10,6),
  lng numeric(10,6),
  notes text,
  source text check (source in ('lead', 'manual', 'import')) default 'manual',
  lead_id uuid references leads(id),
  stripe_customer_id text,
  card_last4 text,
  card_brand text,
  card_on_file boolean default false,
  status text check (status in ('active', 'inactive', 'cancelled')) default 'active',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Recurring service plans
create table service_plans (
  id uuid primary key default gen_random_uuid(),
  company_id uuid references companies(id) on delete cascade not null,
  customer_id uuid references customers(id) on delete cascade not null,
  service_id uuid references services(id) not null,
  interval text check (interval in ('monthly','quarterly','semi_annual','annual')) not null,
  price numeric(10,2) not null,
  next_service_date date not null,
  last_service_date date,
  status text check (status in ('active','paused','cancelled')) default 'active',
  auto_charge boolean default false,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Service visits
create table service_visits (
  id uuid primary key default gen_random_uuid(),
  company_id uuid references companies(id) on delete cascade not null,
  customer_id uuid references customers(id) on delete cascade not null,
  service_plan_id uuid references service_plans(id),
  service_id uuid references services(id),
  assigned_tech text,
  scheduled_date date not null,
  scheduled_time_slot text,
  status text check (status in ('scheduled','en_route','in_progress','completed','cancelled','no_show')) default 'scheduled',
  completed_at timestamptz,
  notes text,
  tech_notes text,
  photos jsonb,
  amount_charged numeric(10,2),
  payment_status text check (payment_status in ('pending','charged','failed','waived')) default 'pending',
  stripe_payment_intent_id text,
  invoice_sent boolean default false,
  reminder_sent boolean default false,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Routes
create table routes (
  id uuid primary key default gen_random_uuid(),
  company_id uuid references companies(id) on delete cascade not null,
  name text not null,
  assigned_tech text,
  route_date date not null,
  status text check (status in ('draft','active','completed')) default 'draft',
  stop_order jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- RLS
alter table customers enable row level security;
alter table service_plans enable row level security;
alter table service_visits enable row level security;
alter table routes enable row level security;

create policy "customers: own company only" on customers
  for all using (company_id in (select id from companies where user_id = auth.uid()));
create policy "customers: insert own company" on customers
  for insert with check (company_id in (select id from companies where user_id = auth.uid()));

create policy "service_plans: own company only" on service_plans
  for all using (company_id in (select id from companies where user_id = auth.uid()));
create policy "service_plans: insert own company" on service_plans
  for insert with check (company_id in (select id from companies where user_id = auth.uid()));

create policy "service_visits: own company only" on service_visits
  for all using (company_id in (select id from companies where user_id = auth.uid()));
create policy "service_visits: insert own company" on service_visits
  for insert with check (company_id in (select id from companies where user_id = auth.uid()));

create policy "routes: own company only" on routes
  for all using (company_id in (select id from companies where user_id = auth.uid()));
create policy "routes: insert own company" on routes
  for insert with check (company_id in (select id from companies where user_id = auth.uid()));

-- Indexes
create index idx_customers_company on customers(company_id);
create index idx_customers_status on customers(company_id, status);
create index idx_customers_lead on customers(lead_id);
create index idx_service_plans_customer on service_plans(customer_id);
create index idx_service_plans_next_date on service_plans(next_service_date) where status = 'active';
create index idx_service_visits_customer on service_visits(customer_id);
create index idx_service_visits_date on service_visits(company_id, scheduled_date);
create index idx_service_visits_plan on service_visits(service_plan_id);
create index idx_routes_date on routes(company_id, route_date);
