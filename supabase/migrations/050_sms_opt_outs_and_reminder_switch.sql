-- 1. Opt-outs. A phone number that replied STOP is never texted again until
--    it replies START. Every SMS the app sends is checked against this table.
--    All texts go out from one shared number, so an opt-out is by phone
--    number and applies to every company.
--
--    phone is digits only, without the US country code ("8015550101").
--    company_id records which company's number received the STOP, if known.
--
-- 2. One switch per company for reminder texts (appointments and scheduled
--    visits). Off for every company until they turn it on in Settings.
--
-- Safe to run at any time. Until it is run: no number counts as opted out,
-- and reminder texts are off for every company.

create table if not exists sms_opt_outs (
  phone text primary key,
  company_id uuid references companies(id) on delete set null,
  created_at timestamptz not null default now()
);

-- Only the server (service role) reads or writes this table.
alter table sms_opt_outs enable row level security;

alter table companies
  add column if not exists sms_reminders_enabled boolean not null default false;

-- Make the API see the new table and column straight away.
notify pgrst, 'reload schema';
