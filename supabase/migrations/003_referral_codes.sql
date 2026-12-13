-- =====================================================
-- Let's Build Today - Campus Ambassador referral codes
-- =====================================================

create table public.referral_codes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique
    default ('CA' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6)))
    check (code ~ '^[A-Z0-9-]{4,20}$'),
  ambassador_name text not null,
  chapter_id uuid not null references public.chapters(id) on delete cascade,
  is_active boolean not null default true,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index referral_codes_chapter_idx on public.referral_codes (chapter_id);

create trigger trg_referral_codes_updated before update on public.referral_codes
  for each row execute function public.set_updated_at();

-- every registration can remember which ambassador referred it
alter table public.applications
  add column referral_code text
  references public.referral_codes(code) on update cascade on delete set null;

create index applications_referral_idx on public.applications (referral_code);

-- Only admins who manage that chapter can see / create / edit codes.
-- The public never reads this table directly (the API checks codes with the secret key).
alter table public.referral_codes enable row level security;

create policy "referral_codes: admin read" on public.referral_codes
  for select using (public.can_manage_chapter(chapter_id));
create policy "referral_codes: admin write" on public.referral_codes
  for all using (public.can_manage_chapter(chapter_id))
  with check (public.can_manage_chapter(chapter_id));

-- "Registration opens soon": keep student registration closed for now
update public.forms_config
set is_open = false,
    closed_message = 'Registration opens soon.'
where form_type = 'student'
  and chapter_id in (select id from public.chapters where slug in ('bihar', 'patna'));