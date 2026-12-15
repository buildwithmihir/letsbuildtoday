-- =====================================================
-- Let's Build Today - Events & Initiatives
-- =====================================================

create table public.events (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null check (char_length(title) between 3 and 150),
  kind text not null
    check (kind in ('event', 'workshop', 'campaign', 'initiative', 'community')),
  summary text not null check (char_length(summary) between 10 and 300),
  description text,
  -- the organising chapter (null = the national level, only top admins manage it)
  chapter_id uuid references public.chapters(id) on delete set null,
  starts_at timestamptz not null,
  ends_at timestamptz,
  venue text,
  city text,
  state text,
  poster_url text,
  agenda text,
  eligibility text,
  contact_email text,
  contact_phone text,
  registration_enabled boolean not null default false,
  registration_open boolean not null default false,
  registration_deadline timestamptz,
  capacity int check (capacity is null or capacity between 1 and 100000),
  is_featured boolean not null default false,
  status text not null default 'draft'
    check (status in ('draft', 'published', 'archived')),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint events_end_after_start check (ends_at is null or ends_at >= starts_at),
  constraint events_open_needs_enabled check (not registration_open or registration_enabled)
);

create index events_public_idx on public.events (status, starts_at desc);
create index events_chapter_idx on public.events (chapter_id);

create trigger trg_events_updated before update on public.events
  for each row execute function public.set_updated_at();

-- updates posted on an event page
create table public.event_updates (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  author_id uuid references public.profiles(id) on delete set null,
  note text not null check (char_length(note) between 3 and 1000),
  created_at timestamptz not null default now()
);
create index event_updates_event_idx on public.event_updates (event_id, created_at desc);

-- people who register for an event (private, filled in the next step)
create table public.event_registrations (
  id uuid primary key default gen_random_uuid(),
  reg_code text not null unique
    default ('REG-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))),
  event_id uuid not null references public.events(id) on delete cascade,
  full_name text not null,
  email text not null,
  phone text,
  city text,
  organisation text,
  age int,
  guardian jsonb,
  notes text,
  consent boolean not null check (consent),
  status text not null default 'registered'
    check (status in ('registered', 'cancelled', 'attended')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index event_registrations_unique
  on public.event_registrations (event_id, lower(email));
create index event_registrations_event_idx on public.event_registrations (event_id, created_at desc);

create trigger trg_event_registrations_updated before update on public.event_registrations
  for each row execute function public.set_updated_at();

-- ---------- ROW LEVEL SECURITY ----------
alter table public.events enable row level security;
alter table public.event_updates enable row level security;
alter table public.event_registrations enable row level security;

-- everything in "events" is meant to be public once published
create policy "events: public read published" on public.events
  for select using (status = 'published' or public.can_manage_chapter(chapter_id));
create policy "events: admin insert" on public.events
  for insert with check (public.can_manage_chapter(chapter_id));
create policy "events: admin update" on public.events
  for update using (public.can_manage_chapter(chapter_id))
  with check (public.can_manage_chapter(chapter_id));
create policy "events: admin delete" on public.events
  for delete using (public.can_manage_chapter(chapter_id));

create policy "event_updates: public read" on public.event_updates
  for select using (exists (
    select 1 from public.events e
    where e.id = event_id and (e.status = 'published' or public.can_manage_chapter(e.chapter_id))
  ));
create policy "event_updates: admin write" on public.event_updates
  for all using (exists (
    select 1 from public.events e
    where e.id = event_id and public.can_manage_chapter(e.chapter_id)
  ))
  with check (exists (
    select 1 from public.events e
    where e.id = event_id and public.can_manage_chapter(e.chapter_id)
  ));

-- registrations: no public policy. Our server writes them with the secret key.
create policy "event_registrations: admin read" on public.event_registrations
  for select using (exists (
    select 1 from public.events e
    where e.id = event_id and public.can_manage_chapter(e.chapter_id)
  ));
create policy "event_registrations: admin update" on public.event_registrations
  for update using (exists (
    select 1 from public.events e
    where e.id = event_id and public.can_manage_chapter(e.chapter_id)
  ))
  with check (exists (
    select 1 from public.events e
    where e.id = event_id and public.can_manage_chapter(e.chapter_id)
  ));