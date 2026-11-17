-- The plan a company picked on the pricing page before signing up.
--
-- This is only a remembered choice: Settings > Billing uses it to preselect a
-- plan. It never grants anything. companies.plan is still written only by the
-- Stripe webhook after a paid checkout.
--
-- Safe to run at any time: signup works without the column (the choice is
-- simply not saved).

alter table companies
  add column if not exists signup_plan text
  check (signup_plan in ('starter', 'pro', 'business'));

-- Make the API see the new column straight away.
notify pgrst, 'reload schema';
