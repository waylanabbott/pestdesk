-- Columns the code writes that are missing from the live database.
-- Additive only; safe to run more than once.

-- Defined in 022_invoices.sql but never applied live.
alter table invoices add column if not exists payment_method text;
alter table invoices add column if not exists payment_reference text;

-- 022's list plus 'credit', which api/invoices/[id]/credit writes.
alter table invoices drop constraint if exists invoices_payment_method_check;
alter table invoices add constraint invoices_payment_method_check
  check (payment_method is null
    or payment_method in ('card','cash','check','zelle','ach','other','credit'));

-- Written by api/leads/[id]/convert-and-book; never in a migration.
-- booking_time holds a slot label such as '9:00 AM - 11:00 AM'.
alter table leads add column if not exists booking_date date;
alter table leads add column if not exists booking_time text;

-- Written by api/webhooks/stripe; never in a migration.
alter table companies add column if not exists payment_failed boolean not null default false;
