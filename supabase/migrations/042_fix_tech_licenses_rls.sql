-- Fix tech_licenses: remove overly permissive "service" policies that bypass company scoping
drop policy if exists "tech_licenses: service select" on tech_licenses;
drop policy if exists "tech_licenses: service insert" on tech_licenses;
drop policy if exists "tech_licenses: service update" on tech_licenses;
drop policy if exists "tech_licenses: service delete" on tech_licenses;

-- Ensure owner-scoped policies exist (idempotent)
do $$
begin
  if not exists (
    select 1 from pg_policies where tablename = 'tech_licenses' and policyname = 'tech_licenses: owner select'
  ) then
    execute $p$
      create policy "tech_licenses: owner select" on tech_licenses
        for select using (
          company_id in (select id from companies where user_id = auth.uid())
        )
    $p$;
  end if;

  if not exists (
    select 1 from pg_policies where tablename = 'tech_licenses' and policyname = 'tech_licenses: owner insert'
  ) then
    execute $p$
      create policy "tech_licenses: owner insert" on tech_licenses
        for insert with check (
          company_id in (select id from companies where user_id = auth.uid())
        )
    $p$;
  end if;

  if not exists (
    select 1 from pg_policies where tablename = 'tech_licenses' and policyname = 'tech_licenses: owner update'
  ) then
    execute $p$
      create policy "tech_licenses: owner update" on tech_licenses
        for update using (
          company_id in (select id from companies where user_id = auth.uid())
        )
    $p$;
  end if;

  if not exists (
    select 1 from pg_policies where tablename = 'tech_licenses' and policyname = 'tech_licenses: owner delete'
  ) then
    execute $p$
      create policy "tech_licenses: owner delete" on tech_licenses
        for delete using (
          company_id in (select id from companies where user_id = auth.uid())
        )
    $p$;
  end if;
end$$;
