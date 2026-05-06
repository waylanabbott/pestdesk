alter table companies add column if not exists pestroutes_api_token text;
alter table leads add column if not exists pestroutes_customer_id text;
alter table appointments add column if not exists pestroutes_appointment_id text;
