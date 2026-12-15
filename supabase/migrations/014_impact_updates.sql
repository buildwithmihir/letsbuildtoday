-- =====================================================
-- Let's Build Today - Impact numbers, reports, announcements
-- =====================================================

-- ---------- Impact numbers (typed in by an admin, never calculated) ----------
create table public.impact_stats (
  id uuid primary key default gen_random_uuid(),
  label text not null check (char_length(label) between 2 and 60),
  value bigint not null check (value >= 0 and value <= 1000000000),
  note text check (note is null or char_length(note) <= 160),
  -- only a hint for the admin: which system count to compare with
  ref_key text,
  display_order int not null default 0,
  is_public boolean not null default true,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger trg_impact_stats_updated before update on public.impact_stats
  for each row execute function public.set_updated_at();

-- ---------- Reports and achievements ----------
create table public.impact_reports (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 3 and 150),
  kind text not null check (kind in ('annual', 'activity', 'progress', 'achievement')),
  year int check (year is null or year between 2000 and 2100),
  achieved_on date,
  summary text check (summary is null or char_length(summary) <= 400),
  file_url text check (file_url is null or file_url ~ '^https://'),
  is_public boolean not null default true,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index impact_reports_public_idx on public.impact_reports (is_public, kind, year desc);
create trigger trg_impact_reports_updated before update on public.impact_reports
  for each row execute function public.set_updated_at();

-- ---------- Announcements ----------
create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null check (char_length(title) between 3 and 150),
  body text not null check (char_length(body) between 10 and 8000),
  category text not null
    check (category in ('announcement', 'notice', 'organisation', 'chapter', 'opportunity', 'event')),
  chapter_id uuid references public.chapters(id) on delete set null,
  is_important boolean not null default false,
  publish_at timestamptz not null default now(),
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index announcements_public_idx on public.announcements (status, publish_at desc);
create index announcements_chapter_idx on public.announcements (chapter_id);
create trigger trg_announcements_updated before update on public.announcements
  for each row execute function public.set_updated_at();

-- ---------- ROW LEVEL SECURITY ----------
alter table public.impact_stats enable row level security;
alter table public.impact_reports enable row level security;
alter table public.announcements enable row level security;

create policy "impact_stats: public read" on public.impact_stats
  for select using (is_public or public.my_role() is not null);
create policy "impact_stats: top admins write" on public.impact_stats
  for all using (public.my_role() in ('super_admin', 'national_admin'))
  with check (public.my_role() in ('super_admin', 'national_admin'));

create policy "impact_reports: public read" on public.impact_reports
  for select using (is_public or public.my_role() is not null);
create policy "impact_reports: top admins write" on public.impact_reports
  for all using (public.my_role() in ('super_admin', 'national_admin'))
  with check (public.my_role() in ('super_admin', 'national_admin'));

-- a scheduled announcement becomes public by itself when its time comes
create policy "announcements: public read" on public.announcements
  for select using (
    (status = 'published' and publish_at <= now()) or public.can_manage_chapter(chapter_id)
  );
create policy "announcements: admin insert" on public.announcements
  for insert with check (public.can_manage_chapter(chapter_id));
create policy "announcements: admin update" on public.announcements
  for update using (public.can_manage_chapter(chapter_id))
  with check (public.can_manage_chapter(chapter_id));
create policy "announcements: admin delete" on public.announcements
  for delete using (public.can_manage_chapter(chapter_id));

-- ---------- Public bucket for report PDFs ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('reports', 'reports', true, 5242880, array['application/pdf'])
on conflict (id) do update
  set public = true,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;