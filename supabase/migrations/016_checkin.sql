-- =====================================================
-- Let's Build Today - entry check-in and scanner accounts
-- =====================================================

alter table public.event_registrations
  add column if not exists checked_in_at timestamptz,
  add column if not exists checked_in_by uuid references auth.users(id) on delete set null;

create index if not exists event_registrations_checkin_idx
  on public.event_registrations (event_id, status);

-- volunteers who can only scan entry passes (they are not admins)
create table if not exists public.scanner_accounts (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null check (char_length(full_name) between 2 and 120),
  is_active boolean not null default true,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.scanner_accounts enable row level security;

drop policy if exists "scanner_accounts: read own" on public.scanner_accounts;
create policy "scanner_accounts: read own" on public.scanner_accounts
  for select using (id = auth.uid());

drop policy if exists "scanner_accounts: top admins all" on public.scanner_accounts;
create policy "scanner_accounts: top admins all" on public.scanner_accounts
  for all using (public.my_role() in ('super_admin', 'national_admin'))
  with check (public.my_role() in ('super_admin', 'national_admin'));