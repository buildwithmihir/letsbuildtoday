-- =====================================================
-- Let's Build Today - Partners, enquiries, newsletter
-- =====================================================

-- ---------- Partners (only confirmed ones are ever added) ----------
create table public.partners (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 100),
  category text not null
    check (category in ('institutional', 'educational', 'organisational', 'knowledge', 'supporting')),
  description text check (description is null or char_length(description) <= 300),
  logo_url text check (logo_url is null or logo_url ~ '^https://'),
  website_url text check (website_url is null or website_url ~ '^https://'),
  display_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger trg_partners_updated before update on public.partners
  for each row execute function public.set_updated_at();

-- ---------- Enquiries (contact form and partnership enquiries) ----------
create table public.enquiries (
  id uuid primary key default gen_random_uuid(),
  enq_code text not null unique
    default ('ENQ-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))),
  kind text not null check (kind in ('general', 'partnership', 'other')),
  name text not null,
  email text not null,
  phone text,
  organisation text,
  subject text,
  message text not null check (char_length(message) between 10 and 3000),
  -- null = the national inbox (only top admins see it)
  chapter_id uuid references public.chapters(id) on delete set null,
  status text not null default 'new' check (status in ('new', 'in_progress', 'resolved')),
  admin_remarks text,
  consent boolean not null check (consent),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index enquiries_status_idx on public.enquiries (status, created_at desc);
create index enquiries_email_idx on public.enquiries (lower(email), created_at desc);
create trigger trg_enquiries_updated before update on public.enquiries
  for each row execute function public.set_updated_at();

-- ---------- Newsletter ----------
create table public.newsletter_subscribers (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  -- secret in the unsubscribe link
  token text not null unique,
  status text not null default 'subscribed' check (status in ('subscribed', 'unsubscribed')),
  source text,
  subscribed_at timestamptz not null default now(),
  unsubscribed_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index newsletter_email_unique on public.newsletter_subscribers (lower(email));
create index newsletter_status_idx on public.newsletter_subscribers (status, subscribed_at desc);

-- ---------- ROW LEVEL SECURITY ----------
alter table public.partners enable row level security;
alter table public.enquiries enable row level security;
alter table public.newsletter_subscribers enable row level security;

create policy "partners: public read active" on public.partners
  for select using (is_active or public.my_role() is not null);
create policy "partners: top admins write" on public.partners
  for all using (public.my_role() in ('super_admin', 'national_admin'))
  with check (public.my_role() in ('super_admin', 'national_admin'));

-- enquiries: no public policy. Our server writes them with the secret key.
create policy "enquiries: admin read" on public.enquiries
  for select using (public.can_manage_chapter(chapter_id));
create policy "enquiries: admin update" on public.enquiries
  for update using (public.can_manage_chapter(chapter_id))
  with check (public.can_manage_chapter(chapter_id));

-- subscribers: no public policy. Only top admins can read them.
create policy "newsletter: top admins read" on public.newsletter_subscribers
  for select using (public.my_role() in ('super_admin', 'national_admin'));