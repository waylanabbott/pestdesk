-- Stage-1 lead screening (lib/lead-screening.ts). Every new lead from the
-- quote form or chat is scored before it gets a price or any message. Flagged
-- leads are saved as 'unqualified' with the reason, so the owner can see why
-- and restore one by hand.
--
-- Existing leads are not touched; scripts/screen-leads-dry-run.mjs shows what
-- screening would say about them without writing anything.

begin;

alter table public.leads
  add column if not exists screen_category text
    check (screen_category in ('ok', 'fake_phone', 'duplicate', 'vendor_pitch', 'no_pest_issue')),
  add column if not exists screen_score smallint,
  add column if not exists screen_reasons text[],
  add column if not exists screened_at timestamptz;

-- Duplicate checks look up a company's leads from the last 30 days.
create index if not exists leads_company_created_idx
  on public.leads (company_id, created_at desc);

commit;
