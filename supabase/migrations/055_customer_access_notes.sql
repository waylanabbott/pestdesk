-- Gate codes, alarm codes and lockbox details for a customer's property.
-- The app stores them encrypted (AES-256-GCM, lib/crypto.ts), so this column
-- only ever holds "enc:v1:..." values; it is never searched or filtered on.
--
-- No backfill is needed for credentials: companies.google_calendar_token,
-- gbp_token, pestroutes_api_key and pestroutes_api_token keep their types.
-- The app still reads old plaintext values and encrypts them the next time
-- they are saved (reconnect, or a Google token refresh).

begin;

alter table public.customers
  add column if not exists access_notes text;

comment on column public.customers.access_notes is
  'Encrypted by the app (lib/crypto.ts). Gate, alarm and lockbox codes.';

commit;
