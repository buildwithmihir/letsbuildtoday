-- =====================================================
-- Let's Build Today - every new chapter gets its 3 forms (closed)
-- =====================================================

create or replace function public.create_default_forms()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.level <> 'national' then
    insert into public.forms_config (chapter_id, form_type, is_open, closed_message)
    select new.id, f.ft, false, 'Registration opens soon.'
    from unnest(enum_range(null::public.form_kind)) as f(ft)
    on conflict (chapter_id, form_type) do nothing;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_chapters_default_forms on public.chapters;
create trigger trg_chapters_default_forms
  after insert on public.chapters
  for each row execute function public.create_default_forms();