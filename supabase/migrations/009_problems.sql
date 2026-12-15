-- =====================================================
-- Let's Build Today - sectors + problems
-- =====================================================

-- ---------- SECTORS (the Development Agenda) ----------
create table public.sectors (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name text not null,
  description text,
  display_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_sectors_updated before update on public.sectors
  for each row execute function public.set_updated_at();

alter table public.sectors enable row level security;

create policy "sectors: public read active" on public.sectors
  for select using (is_active or public.my_role() is not null);
create policy "sectors: top admins write" on public.sectors
  for all using (public.my_role() in ('super_admin', 'national_admin'))
  with check (public.my_role() in ('super_admin', 'national_admin'));

insert into public.sectors (slug, name, description, display_order) values
  ('education', 'Education', 'Schools, colleges, access to learning and quality of teaching.', 1),
  ('healthcare', 'Healthcare', 'Hospitals, clinics, medicines and public health.', 2),
  ('infrastructure', 'Infrastructure', 'Roads, water, electricity, housing and public spaces.', 3),
  ('employment-skills', 'Employment & Skill Development', 'Jobs, training and livelihood opportunities.', 4),
  ('agriculture-rural', 'Agriculture & Rural Development', 'Farming, markets and the development of villages.', 5),
  ('environment', 'Environment & Sustainability', 'Pollution, waste, water bodies and green spaces.', 6),
  ('governance', 'Governance & Public Services', 'How public services and offices reach people.', 7),
  ('technology-innovation', 'Technology & Innovation', 'Digital access, tools and local innovation.', 8),
  ('women-child', 'Women & Child Development', 'Safety, health, learning and opportunity for women and children.', 9),
  ('social-development', 'Social Development', 'Inclusion, community welfare and social support.', 10)
on conflict (slug) do nothing;

-- ---------- PROBLEMS ----------
create table public.problems (
  id uuid primary key default gen_random_uuid(),
  problem_code text not null unique
    default ('PRB-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))),
  title text not null check (char_length(title) between 5 and 150),
  category text not null references public.sectors(slug) on update cascade,
  description text not null check (char_length(description) between 30 and 3000),
  state text not null,
  district text not null,
  locality text not null,
  landmark text,
  -- chapter responsible for it (null = only top admins see it)
  chapter_id uuid references public.chapters(id) on delete set null,
  -- private reporter details: never shown publicly
  reporter_name text not null,
  reporter_email text not null,
  reporter_phone text,
  consent boolean not null check (consent),
  -- review and progress
  review_status text not null default 'pending'
    check (review_status in ('pending', 'verified', 'rejected')),
  progress text not null default 'reported'
    check (progress in ('reported', 'assigned', 'in_progress', 'resolved', 'closed')),
  is_public boolean not null default false,
  admin_remarks text,
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index problems_chapter_idx on public.problems (chapter_id);
create index problems_public_idx on public.problems (is_public, review_status, created_at desc);
create index problems_place_idx on public.problems (state, district);
create index problems_category_idx on public.problems (category);
create index problems_reporter_idx on public.problems (lower(reporter_email), created_at desc);

create trigger trg_problems_updated before update on public.problems
  for each row execute function public.set_updated_at();

-- ---------- FILES ATTACHED TO A PROBLEM ----------
create table public.problem_files (
  id uuid primary key default gen_random_uuid(),
  problem_id uuid not null references public.problems(id) on delete cascade,
  path text not null,
  kind text not null check (kind in ('image', 'document')),
  original_name text,
  size_bytes int not null,
  -- a file is shown publicly only when an admin switches this on
  is_public boolean not null default false,
  created_at timestamptz not null default now()
);

create index problem_files_problem_idx on public.problem_files (problem_id);

-- ---------- PROGRESS HISTORY ----------
create table public.problem_updates (
  id uuid primary key default gen_random_uuid(),
  problem_id uuid not null references public.problems(id) on delete cascade,
  author_id uuid references public.profiles(id) on delete set null,
  progress text not null
    check (progress in ('reported', 'assigned', 'in_progress', 'resolved', 'closed')),
  note text,
  is_public boolean not null default true,
  created_at timestamptz not null default now()
);

create index problem_updates_problem_idx on public.problem_updates (problem_id, created_at desc);

-- ---------- ROW LEVEL SECURITY ----------
-- No public policy on purpose: visitors never read these tables directly.
-- Submissions are written by our server (secret key), and public pages
-- read only safe columns through the server.
alter table public.problems enable row level security;
alter table public.problem_files enable row level security;
alter table public.problem_updates enable row level security;

create policy "problems: admin read" on public.problems
  for select using (public.can_manage_chapter(chapter_id));
create policy "problems: admin update" on public.problems
  for update using (public.can_manage_chapter(chapter_id))
  with check (public.can_manage_chapter(chapter_id));

create policy "problem_files: admin read" on public.problem_files
  for select using (exists (
    select 1 from public.problems p
    where p.id = problem_id and public.can_manage_chapter(p.chapter_id)
  ));
create policy "problem_files: admin update" on public.problem_files
  for update using (exists (
    select 1 from public.problems p
    where p.id = problem_id and public.can_manage_chapter(p.chapter_id)
  ))
  with check (exists (
    select 1 from public.problems p
    where p.id = problem_id and public.can_manage_chapter(p.chapter_id)
  ));

create policy "problem_updates: admin all" on public.problem_updates
  for all using (exists (
    select 1 from public.problems p
    where p.id = problem_id and public.can_manage_chapter(p.chapter_id)
  ))
  with check (exists (
    select 1 from public.problems p
    where p.id = problem_id and public.can_manage_chapter(p.chapter_id)
  ));

-- ---------- PRIVATE BUCKET FOR UPLOADS ----------
-- Not public. Only our server (secret key) can read or write files here.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'problem-uploads',
  'problem-uploads',
  false,
  1048576,
  array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;