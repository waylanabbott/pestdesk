-- Google Business Profile token storage
alter table companies add column if not exists gbp_token jsonb;
