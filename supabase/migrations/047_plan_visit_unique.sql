-- A recurring plan can have at most one visit per date. Visits that are not
-- tied to a plan (service_plan_id is null) are not affected.
--
-- This fails if duplicates already exist. Find them first:
--
--   select service_plan_id, scheduled_date, count(*), array_agg(id order by created_at) as visit_ids
--   from service_visits
--   where service_plan_id is not null
--   group by service_plan_id, scheduled_date
--   having count(*) > 1;
--
-- Resolve each pair by hand (keep the visit that has been worked), then run:

create unique index if not exists service_visits_plan_date_unique
  on service_visits (service_plan_id, scheduled_date)
  where service_plan_id is not null;
