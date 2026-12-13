-- =====================================================
-- Let's Build Today - Phase 1 schema
-- =====================================================

create extension if not exists pgcrypto;

-- ---------- ENUMS ----------
create type public.admin_role as enum ('super_admin', 'national_admin', 'state_admin', 'chapter_admin');
create type public.chapter_level as enum ('national', 'state', 'district', 'city');
create type public.form_kind as enum ('volunteer', 'ambassador', 'student');
create type public.application_status as enum ('pending', 'shortlisted', 'approved', 'rejected');

-- ---------- TABLES ----------
create table public.chapters (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name text not null,
  level public.chapter_level not null,
  parent_id uuid references public.chapters(id) on delete set null,
  state text,
  city text,
  description text,
  image_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  role public.admin_role not null,
  chapter_id uuid references public.chapters(id) on delete set null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint chapter_required_for_local_admins
    check (role in ('super_admin', 'national_admin') or chapter_id is not null)
);

create table public.forms_config (
  id uuid primary key default gen_random_uuid(),
  chapter_id uuid not null references public.chapters(id) on delete cascade,
  form_type public.form_kind not null,
  is_open boolean not null default true,
  closed_message text not null default 'Registrations are currently closed. Please check back soon.',
  updated_at timestamptz not null default now(),
  unique (chapter_id, form_type)
);

create table public.applications (
  id uuid primary key default gen_random_uuid(),
  application_code text not null unique
    default ('LBT-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))),
  chapter_id uuid not null references public.chapters(id),
  form_type public.form_kind not null,
  full_name text not null,
  email text not null,
  phone text,
  data jsonb not null default '{}'::jsonb,
  consent boolean not null default false check (consent),
  status public.application_status not null default 'pending',
  admin_remarks text,
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- same email cannot apply twice to the same form of the same chapter
create unique index applications_unique_email
  on public.applications (chapter_id, form_type, lower(email));
create index applications_list_idx
  on public.applications (chapter_id, form_type, status, created_at desc);

create table public.people (
  id uuid primary key default gen_random_uuid(),
  chapter_id uuid references public.chapters(id) on delete cascade,
  name text not null,
  designation text not null,
  category text not null default 'team',
  photo_url text,
  bio text,
  social_links jsonb not null default '{}'::jsonb,
  display_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  table_name text,
  record_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- ---------- updated_at TRIGGER ----------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger trg_chapters_updated before update on public.chapters
  for each row execute function public.set_updated_at();
create trigger trg_forms_config_updated before update on public.forms_config
  for each row execute function public.set_updated_at();
create trigger trg_applications_updated before update on public.applications
  for each row execute function public.set_updated_at();
create trigger trg_people_updated before update on public.people
  for each row execute function public.set_updated_at();

-- ---------- PERMISSION HELPERS ----------
create or replace function public.my_role()
returns public.admin_role language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid() and is_active
$$;

create or replace function public.my_chapter()
returns uuid language sql stable security definer set search_path = public as $$
  select chapter_id from public.profiles where id = auth.uid() and is_active
$$;

-- super/national admin: everything. state/chapter admin: own chapter + chapters directly under it.
create or replace function public.can_manage_chapter(cid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select case
    when public.my_role() in ('super_admin', 'national_admin') then true
    when public.my_role() in ('state_admin', 'chapter_admin') then exists (
      select 1 from public.chapters c
      where c.id = cid
        and (c.id = public.my_chapter() or c.parent_id = public.my_chapter())
    )
    else false
  end
$$;

-- ---------- ROW LEVEL SECURITY ----------
alter table public.chapters enable row level security;
alter table public.profiles enable row level security;
alter table public.forms_config enable row level security;
alter table public.applications enable row level security;
alter table public.people enable row level security;
alter table public.activity_logs enable row level security;

-- chapters
create policy "chapters: public read active" on public.chapters
  for select using (is_active or public.can_manage_chapter(id));
create policy "chapters: super admin write" on public.chapters
  for all using (public.my_role() = 'super_admin')
  with check (public.my_role() = 'super_admin');

-- profiles
create policy "profiles: read own or super admin" on public.profiles
  for select using (id = auth.uid() or public.my_role() = 'super_admin');
create policy "profiles: super admin write" on public.profiles
  for all using (public.my_role() = 'super_admin')
  with check (public.my_role() = 'super_admin');

-- forms_config (public can read open/closed state; admins manage their chapter)
create policy "forms_config: public read" on public.forms_config
  for select using (true);
create policy "forms_config: admin write" on public.forms_config
  for all using (public.can_manage_chapter(chapter_id))
  with check (public.can_manage_chapter(chapter_id));

-- applications: NO public access. Public inserts go through our API (service key).
create policy "applications: admin read" on public.applications
  for select using (public.can_manage_chapter(chapter_id));
create policy "applications: admin update" on public.applications
  for update using (public.can_manage_chapter(chapter_id))
  with check (public.can_manage_chapter(chapter_id));

-- people
create policy "people: public read active" on public.people
  for select using (is_active or public.can_manage_chapter(chapter_id));
create policy "people: admin write" on public.people
  for all using (public.can_manage_chapter(chapter_id))
  with check (public.can_manage_chapter(chapter_id));

-- activity logs
create policy "logs: top admins read" on public.activity_logs
  for select using (public.my_role() in ('super_admin', 'national_admin'));
create policy "logs: admins insert own" on public.activity_logs
  for insert with check (actor_id = auth.uid() and public.my_role() is not null);

-- ---------- SEED DATA ----------
insert into public.chapters (slug, name, level, description)
values ('india', 'Let''s Build Today - National', 'national',
        'The national chapter of Let''s Build Today.');

insert into public.chapters (slug, name, level, state, parent_id, description)
select 'bihar', 'Bihar Chapter', 'state', 'Bihar', id,
       'Let''s Build Today in Bihar.'
from public.chapters where slug = 'india';

insert into public.chapters (slug, name, level, state, city, parent_id, description)
select 'patna', 'Patna Chapter', 'city', 'Bihar', 'Patna', id,
       'Let''s Build Today in Patna.'
from public.chapters where slug = 'bihar';

-- every non-national chapter gets the 3 forms
insert into public.forms_config (chapter_id, form_type)
select c.id, f.ft
from public.chapters c
cross join unnest(enum_range(null::public.form_kind)) as f(ft)
where c.level <> 'national';