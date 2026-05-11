create table if not exists technicians (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id) on delete cascade,
  name text not null,
  phone text,
  email text,
  color text default '#3b82f6',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists idx_technicians_company on technicians(company_id);

alter table technicians enable row level security;

create policy "Company members can view their technicians"
  on technicians for select
  using (company_id in (select id from companies where user_id = auth.uid()));

create policy "Company members can manage their technicians"
  on technicians for all
  using (company_id in (select id from companies where user_id = auth.uid()));
