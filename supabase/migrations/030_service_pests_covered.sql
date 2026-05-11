alter table services add column if not exists pests_covered text[] default '{}';
