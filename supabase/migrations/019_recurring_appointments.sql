alter table appointments add column if not exists is_recurring boolean default false;
alter table appointments add column if not exists recurring_interval text;
alter table appointments add column if not exists parent_appointment_id uuid references appointments(id);
alter table appointments add column if not exists next_scheduled boolean default false;
