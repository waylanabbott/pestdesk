
create table companies (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  name text not null,
  slug text unique not null,
  phone text,
  email text not null,
  address text,
  logo_url text,
  plan text check (plan in ('widget', 'full_site')) default 'widget',
  stripe_customer_id text,
  stripe_subscription_id text,
  onboarding_complete boolean default false,
  google_calendar_token jsonb,
  google_calendar_id text,
  twilio_phone_number text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table services (
  id uuid primary key default gen_random_uuid(),
  company_id uuid references companies(id) on delete cascade not null,
  name text not null,
  description text,
  base_price numeric(10,2),
  price_modifier_json jsonb,
  duration_minutes int default 60,
  is_recurring boolean default false,
  recurring_interval text,
  active boolean default true,
  created_at timestamptz default now()
);

create table leads (
  id uuid primary key default gen_random_uuid(),
  company_id uuid references companies(id) on delete cascade not null,
  channel text check (channel in ('chat', 'voice', 'sms')) not null,
  status text check (status in ('new','qualified','quoted','booked','handed_off','lost')) default 'new',
  homeowner_name text,
  homeowner_phone text,
  homeowner_email text,
  address text,
  pest_type text,
  severity text check (severity in ('low','medium','high')),
  description text,
  quoted_price numeric(10,2),
  quoted_service_id uuid references services(id),
  preferred_date date,
  preferred_time_slot text,
  booked_at timestamptz,
  calendar_event_id text,
  conversation_json jsonb,
  summary text,
  handoff_mode text check (handoff_mode in ('auto','rep')),
  rep_notified_at timestamptz,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table messages (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid references leads(id) on delete cascade not null,
  company_id uuid references companies(id) on delete cascade not null,
  role text check (role in ('user','assistant')) not null,
  content text not null,
  channel text check (channel in ('chat','voice','sms')) not null,
  created_at timestamptz default now()
);

create table appointments (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid references leads(id) on delete cascade not null,
  company_id uuid references companies(id) on delete cascade not null,
  service_id uuid references services(id),
  scheduled_at timestamptz not null,
  duration_minutes int default 60,
  address text not null,
  calendar_event_id text,
  status text check (status in ('scheduled','confirmed','completed','cancelled')) default 'scheduled',
  created_at timestamptz default now()
);

-- Indexes
create index idx_leads_company on leads(company_id);
create index idx_leads_status on leads(company_id, status);
create index idx_messages_lead on messages(lead_id);
create index idx_services_company on services(company_id);
create index idx_appointments_company on appointments(company_id);
create index idx_appointments_scheduled on appointments(company_id, scheduled_at);
create index idx_companies_slug on companies(slug);
create index idx_companies_user on companies(user_id);

-- RLS
alter table companies enable row level security;
alter table services enable row level security;
alter table leads enable row level security;
alter table messages enable row level security;
alter table appointments enable row level security;

create policy "companies: own rows only" on companies for all using (user_id = auth.uid());
create policy "services: own company only" on services for all using (company_id in (select id from companies where user_id = auth.uid()));
create policy "leads: own company only" on leads for all using (company_id in (select id from companies where user_id = auth.uid()));
create policy "messages: own company only" on messages for all using (company_id in (select id from companies where user_id = auth.uid()));
create policy "appointments: own company only" on appointments for all using (company_id in (select id from companies where user_id = auth.uid()));
