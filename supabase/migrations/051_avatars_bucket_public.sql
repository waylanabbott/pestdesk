-- The avatars bucket exists but is private, so the public picture address
-- saved in companies.ai_avatar_url answers "Bucket not found". Migration 015
-- meant it to be public; its "on conflict do nothing" left the existing
-- private bucket as it was.
update storage.buckets set public = true where id = 'avatars';
