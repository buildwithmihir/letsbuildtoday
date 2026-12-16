# Let's Build Today: deployment guide

## What runs where

| Part | Service | Notes |
| --- | --- | --- |
| Website and admin panel | Vercel (Next.js) | One project serves the main site, every chapter subdomain and `/admin` |
| Database, logins, files | Supabase | One project, chapters are separated with row level security |
| Emails | Resend | Needs the domain verified |
| Code | GitHub | Private repository |

All of these accounts must be created in the name of Let's Build Today.

## Environment variables

Set these in Vercel (Project Settings, Environment Variables). A template is in `.env.example`.

| Name | What it is |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase publishable (public) key |
| `SUPABASE_SECRET_KEY` | Supabase secret key. Never share it, never commit it |
| `RESEND_API_KEY` | Resend API key |
| `EMAIL_FROM` | For example `Let's Build Today <hello@yourdomain.in>` (domain must be verified in Resend) |
| `NEXT_PUBLIC_ROOT_DOMAIN` | The main domain only, for example `yourdomain.in` (no https, no www) |

`NEXT_PUBLIC_` values are written into the site when it is built, so after changing one, redeploy.

## Database setup (new Supabase project)

Open Supabase, SQL Editor, and run every file in `supabase/migrations/` in number order
(`001` to `015`), or paste the combined file made with:

    Get-Content supabase\migrations\*.sql | Set-Content supabase\all_migrations.sql -Encoding UTF8

What they create: 001 core tables and security, 002 site content, 003 referral codes,
004 chapter logos, 005 chapter tagline, 006 email log, 007 media bucket and people rules,
008 default forms for new chapters, 009 sectors and problems, 010 ideas, 011 sector texts,
012 events, 013 gallery, 014 impact, reports and announcements, 015 partners, enquiries
and newsletter.

Then in Authentication: create the admin users (Auto Confirm on), switch off
"Allow new users to sign up", and give each admin a role in `public.profiles`.

Do NOT run `supabase/seed.sql` on production. It only contains test data.

## Domain and subdomains

1. In Vercel, Settings, Domains: add `yourdomain.in` and the wildcard `*.yourdomain.in`.
2. Wildcard domains need Vercel to answer the DNS challenge. The simplest way is to point the
   domain's nameservers to `ns1.vercel-dns.com` and `ns2.vercel-dns.com` at the registrar.
   Before changing nameservers, copy every existing DNS record (especially email MX records)
   into Vercel's DNS settings.
3. Wait for DNS (it can take up to 24 to 48 hours).
4. Every chapter then works at `slug.yourdomain.in`. Super Admin creates it in Admin, Chapters.
5. Add `www.yourdomain.in` as a redirect to `yourdomain.in`.

## Emails

1. In Resend, add the domain and put the DNS records it shows into the domain's DNS.
2. When Resend shows the domain as verified, set `EMAIL_FROM` and redeploy.
3. Sent, failed and skipped emails are recorded in the `email_logs` table.

## Before launch checklist

- Delete the test data (see the CLEANUP part of `supabase/seed.sql`).
- Close the forms that should not be open yet (Admin, Form settings).
- Fill the contact email, phone and social links (Admin, Site content).
- Add partners, people and impact numbers only when they are confirmed.
- Check `public/images` has every logo and photo.

## Backups

Use a Supabase plan that includes backups for the production database, and test restoring a
backup once before launch.

## Before every release

Run `npm run build` on your computer. If it passes, push to GitHub and Vercel deploys automatically.