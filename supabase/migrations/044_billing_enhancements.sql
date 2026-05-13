-- Late fee settings on companies
alter table companies add column if not exists late_fee_enabled boolean default false;
alter table companies add column if not exists late_fee_days integer default 30;
alter table companies add column if not exists late_fee_amount numeric(10,2) default 25.00;
alter table companies add column if not exists late_fee_type text check (late_fee_type in ('flat','percent')) default 'flat';

-- Track late fees applied to invoices
alter table invoices add column if not exists late_fee_applied boolean default false;
alter table invoices add column if not exists late_fee_amount numeric(10,2) default 0;

-- Credits / adjustments
alter table invoices add column if not exists discount_amount numeric(10,2) default 0;
alter table invoices add column if not exists credit_applied numeric(10,2) default 0;

-- Receipt tracking
alter table invoices add column if not exists receipt_sent_at timestamptz;

-- Customer portal token (persistent, unlike invoice payment_token)
alter table customers add column if not exists portal_token uuid default gen_random_uuid();
create unique index if not exists idx_customers_portal_token on customers(portal_token);

-- Recurring invoice schedule flag on service plans
alter table service_plans add column if not exists invoice_in_advance boolean default false;
alter table service_plans add column if not exists last_invoiced_date date;
