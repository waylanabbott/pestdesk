-- Allow bi_monthly interval on service_plans (matches appointments table)
alter table service_plans drop constraint if exists service_plans_interval_check;
alter table service_plans add constraint service_plans_interval_check
  check (interval in ('monthly', 'bi_monthly', 'quarterly', 'semi_annual', 'annual'));
