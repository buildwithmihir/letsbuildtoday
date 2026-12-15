-- =====================================================
-- Let's Build Today - Gallery & Stories
-- =====================================================

create table public.gallery_items (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null check (char_length(title) between 3 and 150),
  category text not null
    check (category in ('event', 'field_activity', 'community', 'story', 'interview', 'success_story')),
  description text check (description is null or char_length(description) <= 400),
  body text check (body is null or char_length(body) <= 8000),
  video_url text check (video_url is null or char_length(video_url) <= 300),
  occurred_on date,
  -- the chapter it belongs to (null = national, only top admins manage it)
  chapter_id uuid references public.chapters(id) on delete set null,
  event_id uuid references public.events(id) on delete set null,
  is_featured boolean not null default false,
  status text not null default 'draft'
    check (status in ('draft', 'published', 'archived')),
  -- the admin confirms permission to publish identifiable photos and stories
  consent_confirmed boolean not null default false,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint gallery_published_needs_consent
    check (status <> 'published' or consent_confirmed)
);

create index gallery_items_public_idx on public.gallery_items (status, occurred_on desc, created_at desc);
create index gallery_items_chapter_idx on public.gallery_items (chapter_id);
create index gallery_items_event_idx on public.gallery_items (event_id);

create trigger trg_gallery_items_updated before update on public.gallery_items
  for each row execute function public.set_updated_at();

create table public.gallery_images (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.gallery_items(id) on delete cascade,
  url text not null,
  caption text check (caption is null or char_length(caption) <= 200),
  display_order int not null default 0,
  created_at timestamptz not null default now()
);

create index gallery_images_item_idx on public.gallery_images (item_id, display_order);

-- ---------- ROW LEVEL SECURITY ----------
alter table public.gallery_items enable row level security;
alter table public.gallery_images enable row level security;

-- published entries are public by design
create policy "gallery_items: public read published" on public.gallery_items
  for select using (status = 'published' or public.can_manage_chapter(chapter_id));
create policy "gallery_items: admin insert" on public.gallery_items
  for insert with check (public.can_manage_chapter(chapter_id));
create policy "gallery_items: admin update" on public.gallery_items
  for update using (public.can_manage_chapter(chapter_id))
  with check (public.can_manage_chapter(chapter_id));
create policy "gallery_items: admin delete" on public.gallery_items
  for delete using (public.can_manage_chapter(chapter_id));

create policy "gallery_images: public read" on public.gallery_images
  for select using (exists (
    select 1 from public.gallery_items g
    where g.id = item_id and (g.status = 'published' or public.can_manage_chapter(g.chapter_id))
  ));
create policy "gallery_images: admin write" on public.gallery_images
  for all using (exists (
    select 1 from public.gallery_items g
    where g.id = item_id and public.can_manage_chapter(g.chapter_id)
  ))
  with check (exists (
    select 1 from public.gallery_items g
    where g.id = item_id and public.can_manage_chapter(g.chapter_id)
  ));