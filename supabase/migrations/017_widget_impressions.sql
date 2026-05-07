create table if not exists widget_impressions (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id) on delete cascade,
  created_at timestamptz not null default now()
);

create index idx_widget_impressions_company on widget_impressions(company_id, created_at);

-- No RLS — this is written by the service client from an unauthenticated widget
alter table widget_impressions enable row level security;

create policy "widget_impressions: service insert" on widget_impressions
  for insert with check (true);

create policy "widget_impressions: owner read" on widget_impressions
  for select using (
    company_id in (select id from companies where user_id = auth.uid())
  );
