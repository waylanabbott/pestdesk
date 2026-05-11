-- Add recurrence pattern fields to service_plans
-- Supports "the 5th of every month" (day_of_month) and "first Thursday every other month" (day_of_week)

alter table service_plans add column if not exists recurrence_type text
  check (recurrence_type in ('day_of_month', 'day_of_week'))
  default 'day_of_month';

-- For day_of_month: 1-31 (which day of the month)
-- For day_of_week: 0=Sun, 1=Mon, 2=Tue, 3=Wed, 4=Thu, 5=Fri, 6=Sat
alter table service_plans add column if not exists recurrence_day int;

-- Only used for day_of_week: 1=first, 2=second, 3=third, 4=fourth, 5=last
alter table service_plans add column if not exists recurrence_week int;

-- Add bi_monthly interval option
alter table service_plans drop constraint if exists service_plans_interval_check;
alter table service_plans add constraint service_plans_interval_check
  check (interval in ('monthly', 'bi_monthly', 'quarterly', 'semi_annual', 'annual'));

-- Add preferred time slot for auto-scheduled visits
alter table service_plans add column if not exists preferred_time_slot text;

-- Add preferred tech for auto-scheduled visits
alter table service_plans add column if not exists preferred_tech text;
