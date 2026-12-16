-- =====================================================
-- TEST DATA. Launch se pehle neeche wala CLEANUP chala dena.
-- =====================================================

-- 1) Bihar aur Patna ke saare forms khol do (testing ke liye)
update public.forms_config
set is_open = true,
    closed_message = 'Registrations are currently closed.'
where chapter_id in (
  select id from public.chapters where slug in ('bihar', 'patna')
);

-- 2) Ek test problem (verified aur public)
insert into public.problems
  (title, category, description, state, district, locality,
   reporter_name, reporter_email, consent, review_status, progress, is_public)
values
  ('TEST: Broken streetlights near the bus stand', 'infrastructure',
   'The streetlights near the main bus stand have not worked for three weeks, so the road is unsafe for students after evening classes.',
   'Bihar', 'Patna', 'Boring Road',
   'Test Reporter', 'test-reporter@example.com', true, 'verified', 'in_progress', true);

-- 3) Ek test idea jo us problem se jura hai (approved aur public)
insert into public.ideas
  (title, category, problem_id, state, explanation, proposed_solution,
   expected_impact, submitter_name, submitter_email, show_name, consent,
   review_status, stage, is_public, is_featured)
select
  'TEST: Solar streetlights run by the local youth club', 'infrastructure', p.id, 'Bihar',
  'Many bus stands in the city have no working lights, and repairs by the local office take weeks.',
  'Install solar-powered streetlights and let a trained youth club group check and repair them every month.',
  'Safer roads in the evening for students and shop owners.',
  'Test Submitter', 'test-submitter@example.com', true, true,
  'approved', 'under_consideration', true, true
from public.problems p
where p.title like 'TEST:%'
limit 1;

-- 4) Ek test event (published, registration khula)
insert into public.events
  (slug, title, kind, summary, description, starts_at, venue, city, state,
   registration_enabled, registration_open, status)
values
  ('test-ideas-workshop', 'TEST: Student Ideas Workshop', 'workshop',
   'A test workshop to check the events page and the registration form.',
   'This is only a test event. Delete it before launch.',
   now() + interval '14 days', 'Town Hall', 'Patna', 'Bihar',
   true, true, 'published');

-- =====================================================
-- CLEANUP (launch se pehle ye chalao)
-- =====================================================
-- delete from public.event_registrations where event_id in (select id from public.events where slug = 'test-ideas-workshop');
-- delete from public.events where slug = 'test-ideas-workshop';
-- delete from public.ideas where title like 'TEST:%';
-- delete from public.problems where title like 'TEST:%';