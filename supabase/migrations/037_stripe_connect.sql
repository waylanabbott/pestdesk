-- Stripe Connect: per-company connected accounts
alter table companies add column if not exists stripe_connect_account_id text;
alter table companies add column if not exists stripe_connect_charges_enabled boolean default false;
alter table companies add column if not exists stripe_connect_payouts_enabled boolean default false;

-- Payment token for public "Pay Now" links
alter table invoices add column if not exists payment_token uuid default gen_random_uuid();
create unique index if not exists idx_invoices_payment_token on invoices(payment_token);
