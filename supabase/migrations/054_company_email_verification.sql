-- Signup confirms the login email in Supabase Auth without checking it (the
-- user is signed in straight away), so the app tracks its own proof that the
-- owner controls the address. Actions that cost money or send messages need it.

begin;

alter table public.companies
  add column if not exists email_verified_at timestamptz,
  add column if not exists email_verification_token_hash text,
  add column if not exists email_verification_sent_at timestamptz;

-- Keep current accounts working: everyone who signed up before this counts as
-- verified.
update public.companies
set email_verified_at = coalesce(created_at, now())
where email_verified_at is null;

-- Same guard as 052, plus the verification columns, so an owner can't mark
-- their own email as verified through the API.
create or replace function public.guard_company_protected_columns()
returns trigger
language plpgsql
as $$
begin
  if coalesce(auth.role(), '') not in ('anon', 'authenticated') then
    return new;
  end if;

  if new.user_id is distinct from old.user_id
    or new.plan is distinct from old.plan
    or new.signup_plan is distinct from old.signup_plan
    or new.stripe_customer_id is distinct from old.stripe_customer_id
    or new.stripe_subscription_id is distinct from old.stripe_subscription_id
    or new.stripe_connect_account_id is distinct from old.stripe_connect_account_id
    or new.stripe_connect_charges_enabled is distinct from old.stripe_connect_charges_enabled
    or new.stripe_connect_payouts_enabled is distinct from old.stripe_connect_payouts_enabled
    or new.payment_failed is distinct from old.payment_failed
    or new.twilio_phone_number is distinct from old.twilio_phone_number
    or new.email_verified_at is distinct from old.email_verified_at
    or new.email_verification_token_hash is distinct from old.email_verification_token_hash
    or new.email_verification_sent_at is distinct from old.email_verification_sent_at
  then
    raise exception 'These company fields can only be changed by the server'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

create index if not exists companies_email_verification_token_hash_idx
  on public.companies (email_verification_token_hash)
  where email_verification_token_hash is not null;

commit;
