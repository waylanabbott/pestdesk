-- SMS tracking columns on appointments
alter table appointments add column if not exists sms_confirmed_sent boolean default false;
alter table appointments add column if not exists sms_reminder_sent boolean default false;
alter table appointments add column if not exists sms_reminder_scheduled_at timestamptz;

-- PestRoutes integration columns on companies
alter table companies add column if not exists pestroutes_api_key text;
alter table companies add column if not exists pestroutes_subdomain text;
alter table companies add column if not exists calendar_provider text check (calendar_provider in ('google', 'pestroutes')) default 'google';

-- Voice call tracking
alter table leads add column if not exists twilio_call_sid text;
alter table leads add column if not exists call_duration_seconds int;
