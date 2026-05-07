alter table companies add column if not exists onboarding_email_2_sent boolean default false;
alter table companies add column if not exists onboarding_email_3_sent boolean default false;
alter table companies add column if not exists onboarding_completed_at timestamptz;

-- Backfill: if already onboarded, set completed_at to now so they don't get email 3
update companies set onboarding_completed_at = now() where onboarding_complete = true and onboarding_completed_at is null;
