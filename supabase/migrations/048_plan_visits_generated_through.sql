-- Recurring plans remember how far their visits have been generated.
--
-- Visit generation (the 6am cron and the "Generate visits" button) never goes
-- back to a cycle at or before this date. Without it, a plan visit that was
-- moved to another day, cancelled or deleted was created again on its
-- original date the next time generation ran.
--
-- Safe to run at any time: the app works without the column (it then only
-- checks whether the plan already has a visit on the same date).

alter table service_plans
  add column if not exists visits_generated_through date;

-- Start every existing plan at its latest visit, so nothing already on the
-- schedule is generated again.
update service_plans p
set visits_generated_through = v.latest
from (
  select service_plan_id, max(scheduled_date) as latest
  from service_visits
  where service_plan_id is not null
  group by service_plan_id
) v
where v.service_plan_id = p.id
  and p.visits_generated_through is null;

-- Make the API see the new column straight away.
notify pgrst, 'reload schema';
