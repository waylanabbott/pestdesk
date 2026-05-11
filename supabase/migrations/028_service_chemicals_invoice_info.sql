-- Optional chemicals/products list per service (populated during onboarding)
alter table services add column if not exists chemicals_json jsonb default '[]';

-- Additional service info on invoices (technician, chemicals, issues, locations)
alter table invoices add column if not exists additional_info jsonb default null;
