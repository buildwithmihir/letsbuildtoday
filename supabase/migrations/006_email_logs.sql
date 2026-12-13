-- =====================================================
-- Let's Build Today - email delivery log
-- =====================================================

create table public.email_logs (
  id uuid primary key default gen_random_uuid(),
  application_id uuid references public.applications(id) on delete set null,
  chapter_id uuid references public.chapters(id) on delete set null,
  to_email text not null,
  template text not null,
  subject text not null,
  status text not null check (status in ('sent', 'failed', 'skipped')),
  provider_id text,
  error text,
  created_at timestamptz not null default now()
);

create index email_logs_application_idx on public.email_logs (application_id);
create index email_logs_created_idx on public.email_logs (created_at desc);

alter table public.email_logs enable row level security;

-- Admins can read the log of chapters they manage.
-- Nobody can write from the browser: only our server (secret key) inserts rows.
create policy "email_logs: admin read" on public.email_logs
  for select using (public.can_manage_chapter(chapter_id));