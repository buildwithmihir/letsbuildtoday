-- =====================================================
-- Let's Build Today - content for the Development Agenda pages
-- =====================================================

alter table public.sectors
  add column icon text not null default 'compass',
  add column intro text,
  add column why_it_matters text,
  add column challenges text,
  add column priorities text,
  add column resources text;

-- starting text (general statements, no numbers); editable from the admin panel

update public.sectors set icon = 'education',
  intro = $$Education shapes what young people can become. This sector covers schools, colleges, access to learning and the quality of teaching.$$,
  why_it_matters = $$A good education opens doors to jobs, confidence and informed citizenship. Where learning is weak, the gap between communities grows with every generation.$$,
  challenges = $$Schools that lack teachers, classrooms or basic facilities.
Students who drop out because of distance, cost or family pressure.
Learning that does not prepare young people for real work.
Unequal access for girls, rural areas and disadvantaged families.$$,
  priorities = $$Make sure every child can reach a school and stay in it.
Improve the quality of teaching and learning.
Link classroom learning to skills and careers.
Bring communities and students into school improvement.$$
where slug = 'education';

update public.sectors set icon = 'health',
  intro = $$Healthcare is about people being able to stay well and to get treated when they are not. This sector covers hospitals, clinics, medicines and public health.$$,
  why_it_matters = $$Good health keeps families working and children learning. When care is far away or unaffordable, illness quickly turns into hardship.$$,
  challenges = $$Clinics and hospitals that are far away, understaffed or short of medicines.
Low awareness of prevention, nutrition and hygiene.
Costs that push families into debt.
Weak emergency and ambulance access in remote areas.$$,
  priorities = $$Bring basic care closer to every community.
Spread awareness on prevention, nutrition and hygiene.
Make sure medicines and trained staff are available.
Strengthen emergency response.$$
where slug = 'healthcare';

update public.sectors set icon = 'infrastructure',
  intro = $$Infrastructure is what everyday life runs on: roads, water, electricity, housing and public spaces.$$,
  why_it_matters = $$Reliable basics make it possible to study, work, trade and stay safe. Without them, every other kind of progress slows down.$$,
  challenges = $$Roads that are broken, unlit or unsafe.
Unreliable drinking water, drainage and electricity.
Public spaces that are poorly maintained.
Slow repairs and unclear responsibility.$$,
  priorities = $$Fix the basics that affect daily life first.
Make roads, water and power dependable.
Keep public spaces safe, lit and clean.
Make it easy for people to report and track repairs.$$
where slug = 'infrastructure';

update public.sectors set icon = 'jobs',
  intro = $$This sector is about work: jobs, training and the chance to earn a living with dignity.$$,
  why_it_matters = $$Young people with skills and opportunities build stable families and stronger local economies. Without them, talent leaves or goes unused.$$,
  challenges = $$Too few local jobs and livelihood options.
Skills that are taught do not match what employers need.
Little guidance for first-time job seekers.
Limited support for small businesses and start-ups.$$,
  priorities = $$Connect training with real local jobs.
Give young people career guidance and mentors.
Support small businesses and self-employment.
Open pathways for women and rural youth.$$
where slug = 'employment-skills';

update public.sectors set icon = 'agriculture',
  intro = $$Agriculture and rural development look at farming, markets and the growth of villages.$$,
  why_it_matters = $$Millions of families depend on farming. Better incomes and services in villages keep communities strong and reduce forced migration.$$,
  challenges = $$Uncertain prices and weak access to markets.
Water shortages and changing weather.
Limited access to credit, storage and modern methods.
Services such as schools and clinics that are far from villages.$$,
  priorities = $$Help farmers reach fair markets.
Promote water-wise and sustainable farming.
Share knowledge, tools and information on credit.
Improve village services and connectivity.$$
where slug = 'agriculture-rural';

update public.sectors set icon = 'environment',
  intro = $$Environment and sustainability cover pollution, waste, water bodies, green spaces and a healthy future.$$,
  why_it_matters = $$Clean air, water and land are the base of health and livelihoods. Damage done today is paid for by the next generation.$$,
  challenges = $$Waste that is not collected, sorted or recycled.
Polluted rivers, ponds and air.
Loss of trees and green spaces.
Low awareness of everyday sustainable habits.$$,
  priorities = $$Reduce, sort and recycle waste at the local level.
Protect and clean local water bodies.
Grow and care for trees and green spaces.
Build everyday habits of sustainability.$$
where slug = 'environment';

update public.sectors set icon = 'governance',
  intro = $$Governance and public services are about how offices, schemes and services actually reach people.$$,
  why_it_matters = $$When services are clear, fair and easy to use, people trust them and use them. When they are not, those who need help most are left out.$$,
  challenges = $$Hard-to-follow processes and long waiting times.
People not knowing what they are entitled to.
Complaints that go unanswered.
Little information on how decisions are made.$$,
  priorities = $$Make services simple and easy to access.
Spread clear information about rights and schemes.
Make it easy to raise and track complaints.
Encourage openness in public decisions.$$
where slug = 'governance';

update public.sectors set icon = 'technology',
  intro = $$Technology and innovation look at digital access, useful tools and ideas that come up from the ground.$$,
  why_it_matters = $$Technology can make services faster and learning wider, but only if people can reach it and use it with confidence.$$,
  challenges = $$Patchy internet and a lack of devices.
Low digital skills, especially outside cities.
Tools built without understanding local needs.
Few places for young innovators to test their ideas.$$,
  priorities = $$Widen digital access and skills.
Build tools that solve local problems.
Back young innovators with mentors and platforms.
Keep people's data safe and private.$$
where slug = 'technology-innovation';

update public.sectors set icon = 'women',
  intro = $$This sector focuses on the safety, health, learning and opportunities of women and children.$$,
  why_it_matters = $$When women and children are safe, healthy and heard, the whole community benefits.$$,
  challenges = $$Safety concerns in public spaces and at home.
Limited access to health, nutrition and education.
Fewer chances for girls and women to work or lead.
Low awareness of rights and support services.$$,
  priorities = $$Make homes, schools and public spaces safer.
Improve nutrition, health care and schooling for children.
Create opportunities for women to learn, earn and lead.
Spread awareness of rights and help services.$$
where slug = 'women-child';

update public.sectors set icon = 'social',
  intro = $$Social development is about inclusion, welfare and communities that look after each other.$$,
  why_it_matters = $$Strong communities support those who are left behind and give everyone a fair chance to take part.$$,
  challenges = $$People left out because of income, disability, age or background.
Weak support for the elderly and for people with disabilities.
Gaps between welfare schemes and the people who need them.
Too few community spaces and shared activities.$$,
  priorities = $$Include the people who are most often left out.
Connect families to the support available to them.
Build community spaces and volunteering.
Encourage kindness, respect and cooperation.$$
where slug = 'social-development';