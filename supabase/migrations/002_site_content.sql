-- =====================================================
-- Let's Build Today - editable homepage content
-- =====================================================

create table public.site_content (
  key text primary key,
  value jsonb not null,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

alter table public.site_content enable row level security;

-- anyone can read the content shown on the website
create policy "site_content: public read" on public.site_content
  for select using (true);

-- only top admins can edit it
create policy "site_content: top admins write" on public.site_content
  for all using (public.my_role() in ('super_admin', 'national_admin'))
  with check (public.my_role() in ('super_admin', 'national_admin'));

create trigger trg_site_content_updated before update on public.site_content
  for each row execute function public.set_updated_at();

-- starting content (editable later from the admin panel)
insert into public.site_content (key, value) values
  ('about_eyebrow', to_jsonb($$About Us$$::text)),
  ('about_heading', to_jsonb($$A Movement by the Youth, for the Nation$$::text)),
  ('about_body', to_jsonb($$Let’s Build Today is a youth-led initiative that brings students, creators, institutions and communities together to turn ideas into real-world action.$$::text)),
  ('about_body_2', to_jsonb($$We bring people together to identify real-world problems, develop practical solutions and contribute towards the long-term development of communities, states and the nation.$$::text)),
  ('vision', to_jsonb($$A developed, inclusive and progressive society where communities actively participate in identifying and solving their problems.$$::text)),
  ('mission', to_jsonb($$To connect young people, communities, institutions and decision-makers to identify challenges, develop practical solutions and encourage meaningful action.$$::text))
on conflict (key) do nothing;