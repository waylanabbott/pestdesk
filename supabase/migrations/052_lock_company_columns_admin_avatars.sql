-- Security pass: data isolation.
--
-- 1. Owners could write any column of their own companies row straight through
--    PostgREST with the anon key, because the RLS policy only checks the row.
--    That allowed a free plan upgrade, swapping Stripe IDs, or claiming another
--    tenant's Twilio number (inbound calls and SMS are routed by it).
--    Every legitimate writer of these columns runs with the service role.
-- 2. Admin policies trusted the email claim in the JWT. Admin now needs
--    app_metadata.admin, which only the service role can set.
-- 3. Any logged-in user could overwrite any file in the avatars bucket, and the
--    bucket accepted any file type and size.
-- 4. widget_impressions accepted inserts from anyone. The only writer uses the
--    service role.

begin;

-- 1. Protected company columns -------------------------------------------------

create or replace function public.guard_company_protected_columns()
returns trigger
language plpgsql
as $$
begin
  -- Only requests made with the anon key or a user session are restricted.
  -- The service role and direct database sessions (migrations) pass.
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
  then
    raise exception 'These company fields can only be changed by the server'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

drop trigger if exists companies_guard_protected_columns on public.companies;
create trigger companies_guard_protected_columns
  before update on public.companies
  for each row execute function public.guard_company_protected_columns();

-- Companies are only created by /api/signup and /api/admin/onboard, both with
-- the service role, so users never need to insert one themselves.
drop policy if exists "companies: insert own" on public.companies;

-- One company per Twilio number, so inbound routing can never be ambiguous.
-- Checked before writing: no duplicates exist today.
create unique index if not exists companies_twilio_phone_number_key
  on public.companies (twilio_phone_number)
  where twilio_phone_number is not null;

-- 2. Admin policies use app_metadata, not the email claim ----------------------

do $$
declare
  t text;
begin
  foreach t in array array['appointments', 'companies', 'leads', 'messages', 'services'] loop
    execute format('drop policy if exists %I on public.%I', 'admin: full access to ' || t, t);
    execute format(
      'create policy %I on public.%I for all using (coalesce((auth.jwt() -> ''app_metadata'' ->> ''admin'')::boolean, false))',
      'admin: full access to ' || t, t
    );
  end loop;
end $$;

-- Mark the existing admin accounts. lib/admin.ts now requires this flag too.
update auth.users
set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"admin": true}'::jsonb
where lower(email) in ('waylan@getdavid.ai', 'waylan.abbott@gmail.com', 'jakob@getdavid.ai');

-- 3. Avatars: owner-only writes, images only ------------------------------------

update storage.buckets
set file_size_limit = 5242880, -- 5 MB, same as the upload form
    allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp', 'image/gif']
where id = 'avatars';

-- Files live at <company_id>/avatar.<ext> (components/setup/PersonaForm.tsx).
drop policy if exists "avatars: auth upload" on storage.objects;
create policy "avatars: auth upload" on storage.objects
  for insert with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] in (select id::text from public.companies where user_id = auth.uid())
  );

drop policy if exists "avatars: auth update" on storage.objects;
create policy "avatars: auth update" on storage.objects
  for update using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] in (select id::text from public.companies where user_id = auth.uid())
  );

-- 4. Widget impressions are written by the server only --------------------------

drop policy if exists "widget_impressions: service insert" on public.widget_impressions;

-- Duplicate tech_licenses policies (owner * and * own are identical) ------------
drop policy if exists "tech_licenses: owner select" on public.tech_licenses;
drop policy if exists "tech_licenses: owner insert" on public.tech_licenses;
drop policy if exists "tech_licenses: owner update" on public.tech_licenses;
drop policy if exists "tech_licenses: owner delete" on public.tech_licenses;

commit;
