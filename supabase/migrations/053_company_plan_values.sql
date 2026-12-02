-- The Stripe webhook saves plan = 'starter' | 'pro' | 'business' (lib/plans.ts),
-- but the check from 001 only allowed 'widget' and 'full_site'. That update
-- also carries the subscription id, so a paid checkout saved nothing. Keep the
-- old values for existing rows.

begin;

alter table public.companies drop constraint if exists companies_plan_check;
alter table public.companies add constraint companies_plan_check
  check (plan in ('widget', 'full_site', 'starter', 'pro', 'business'));

commit;
