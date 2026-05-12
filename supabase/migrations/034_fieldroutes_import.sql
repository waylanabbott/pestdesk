-- Track FieldRoutes IDs on imported records for deduplication
alter table customers add column if not exists fieldroutes_customer_id integer;
alter table service_plans add column if not exists fieldroutes_subscription_id integer;
alter table service_visits add column if not exists fieldroutes_appointment_id integer;
alter table invoices add column if not exists fieldroutes_ticket_id integer;

create index if not exists idx_customers_fr_id on customers(fieldroutes_customer_id) where fieldroutes_customer_id is not null;
create index if not exists idx_service_plans_fr_id on service_plans(fieldroutes_subscription_id) where fieldroutes_subscription_id is not null;
create index if not exists idx_service_visits_fr_id on service_visits(fieldroutes_appointment_id) where fieldroutes_appointment_id is not null;
create index if not exists idx_invoices_fr_id on invoices(fieldroutes_ticket_id) where fieldroutes_ticket_id is not null;
