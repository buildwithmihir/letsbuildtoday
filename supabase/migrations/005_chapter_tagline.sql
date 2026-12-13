-- Each chapter can have its own headline
alter table public.chapters add column tagline text;

-- Bihar chapter content (taken from the client's poster)
update public.chapters
set tagline = 'Your idea. Your city. Your move.',
    description = 'Let’s Build Today is a student ideas competition for Class 7 to graduation. Spot a problem around you. Propose a fix. Bring it to Bihar.'
where slug = 'bihar';