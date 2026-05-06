-- Feature 1: AI persona customization
alter table companies add column if not exists ai_name text default 'Alex';
alter table companies add column if not exists ai_greeting text default 'Hi, this is {ai_name} with {company_name}! How can I help you today?';
alter table companies add column if not exists ai_sign_off text default 'Is there anything else I can help you with?';
alter table companies add column if not exists handoff_mode text check (handoff_mode in ('auto', 'rep')) default 'rep';

-- Feature 2: Recurring service auto-scheduling
alter table appointments add column if not exists is_recurring boolean default false;
alter table appointments add column if not exists recurring_interval text check (recurring_interval in ('monthly', 'quarterly', 'semi_annual', 'annual'));
alter table appointments add column if not exists parent_appointment_id uuid references appointments(id);
alter table appointments add column if not exists auto_scheduled boolean default false;
