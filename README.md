# Let's Build Today

Website, chapter sites and admin panel for Let's Build Today. Built with Next.js, Supabase,
Resend, Tailwind CSS v4, Framer Motion, GSAP and three.js.

## Run on your computer (Windows)

1. Install Node.js (LTS).
2. In the project folder:

        npm install
        Copy-Item .env.example .env.local

3. Fill `.env.local` with the Supabase and Resend keys.
4. Run the migrations in `supabase/migrations/` (see `DEPLOYMENT.md`).
5. Start:

        npm run dev

Main site: http://localhost:3000
Admin panel: http://localhost:3000/admin
Chapter site (Chrome opens this by itself): http://bihar.localhost:3000

## Useful commands

    npm run dev      start the development server
    npm run build    production build (run before every release)
    npm run lint     check the code

## Where things are

- `src/app/(main)`: public pages of the main site
- `src/app/c/[chapter]`: chapter sites (the proxy rewrites `slug.domain` to this)
- `src/app/admin`: admin panel
- `src/app/api`: form submissions and CSV exports
- `src/lib`: rules, validators, emails, data access
- `supabase/migrations`: the database, run in number order

More in `DEPLOYMENT.md`.