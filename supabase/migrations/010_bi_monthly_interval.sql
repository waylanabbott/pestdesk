alter table appointments drop constraint if exists appointments_recurring_interval_check;
alter table appointments add constraint appointments_recurring_interval_check
  check (recurring_interval in ('monthly', 'bi_monthly', 'quarterly', 'semi_annual', 'annual'));
