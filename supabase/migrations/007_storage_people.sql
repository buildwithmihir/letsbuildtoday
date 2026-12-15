-- =====================================================
-- Let's Build Today - media storage + people rules
-- =====================================================

-- Public bucket for photos shown on the website.
-- Anyone can view files. Only our server (secret key) can upload or delete.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'site-media',
  'site-media',
  true,
  1048576,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Allowed categories for people shown on the website
alter table public.people
  add constraint people_category_check
  check (category in (
    'founder', 'national_leadership', 'state_head', 'district_head',
    'city_head', 'advisor', 'team', 'volunteer'
  ));

alter table public.people
  add constraint people_name_length
  check (char_length(name) between 2 and 120);