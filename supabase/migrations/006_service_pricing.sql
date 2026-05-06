-- Add recurring price (separate from one-time base_price) and service category
alter table services add column if not exists recurring_price numeric(10,2);
alter table services add column if not exists service_category text check (service_category in ('standard', 'specialty')) default 'specialty';
