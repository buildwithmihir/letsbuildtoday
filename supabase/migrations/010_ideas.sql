-- =====================================================
-- Let's Build Today - Ideas & Solutions
-- =====================================================

create table public.ideas (
  id uuid primary key default gen_random_uuid(),
  idea_code text not null unique
    default ('IDEA-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))),
  title text not null check (char_length(title) between 5 and 150),
  category text not null references public.sectors(slug) on update cascade,
  -- the problem this idea responds to (optional)
  problem_id uuid references public.problems(id) on delete set null,
  state text,
  chapter_id uuid references public.chapters(id) on delete set null,
  explanation text not null check (char_length(explanation) between 30 and 3000),
  proposed_solution text not null check (char_length(proposed_solution) between 30 and 3000),
  expected_impact text not null check (char_length(expected_impact) between 10 and 1500),
  resources text,
  -- private submitter details; the name is public only if show_name is true
  submitter_name text not null,
  submitter_email text not null,
  show_name boolean not null default false,
  consent boolean not null check (consent),
  review_status text not null default 'pending'
    check (review_status in ('pending', 'approved', 'rejected')),
  stage text not null default 'under_consideration'
    check (stage in ('under_consideration', 'being_implemented', 'implemented')),
  is_featured boolean not null default false,
  is_public boolean not null default false,
  admin_remarks text,
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- only an approved idea can be public, only a public idea can be featured
  constraint ideas_public_needs_approval check (not is_public or review_status = 'approved'),
  constraint ideas_featured_needs_public check (not is_featured or is_public)
);

create index ideas_public_idx on public.ideas (is_public, review_status, created_at desc);
create index ideas_problem_idx on public.ideas (problem_id);
create index ideas_chapter_idx on public.ideas (chapter_id);
create index ideas_category_idx on public.ideas (category);
create index ideas_submitter_idx on public.ideas (lower(submitter_email), created_at desc);

create trigger trg_ideas_updated before update on public.ideas
  for each row execute function public.set_updated_at();

create table public.idea_files (
  id uuid primary key default gen_random_uuid(),
  idea_id uuid not null references public.ideas(id) on delete cascade,
  path text not null,
  original_name text,
  size_bytes int not null,
  created_at timestamptz not null default now()
);
create index idea_files_idea_idx on public.idea_files (idea_id);

create table public.idea_updates (
  id uuid primary key default gen_random_uuid(),
  idea_id uuid not null references public.ideas(id) on delete cascade,
  author_id uuid references public.profiles(id) on delete set null,
  stage text not null
    check (stage in ('under_consideration', 'being_implemented', 'implemented')),
  note text,
  is_public boolean not null default true,
  created_at timestamptz not null default now()
);
create index idea_updates_idea_idx on public.idea_updates (idea_id, created_at desc);

-- No public policy on purpose: visitors never read these tables directly.
alter table public.ideas enable row level security;
alter table public.idea_files enable row level security;
alter table public.idea_updates enable row level security;

create policy "ideas: admin read" on public.ideas
  for select using (public.can_manage_chapter(chapter_id));
create policy "ideas: admin update" on public.ideas
  for update using (public.can_manage_chapter(chapter_id))
  with check (public.can_manage_chapter(chapter_id));

create policy "idea_files: admin read" on public.idea_files
  for select using (exists (
    select 1 from public.ideas i
    where i.id = idea_id and public.can_manage_chapter(i.chapter_id)
  ));

create policy "idea_updates: admin all" on public.idea_updates
  for all using (exists (
    select 1 from public.ideas i
    where i.id = idea_id and public.can_manage_chapter(i.chapter_id)
  ))
  with check (exists (
    select 1 from public.ideas i
    where i.id = idea_id and public.can_manage_chapter(i.chapter_id)
  ));