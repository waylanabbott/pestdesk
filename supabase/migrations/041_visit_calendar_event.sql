-- Track Google Calendar event ID for service visits
alter table service_visits add column if not exists calendar_event_id text;
