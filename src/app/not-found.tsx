import { Logo } from "@/components/layout/Navbar";

// Absolute link: on a chapter subdomain a relative "/" would lead right back here.
const ROOT = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "localhost:3000";
const MAIN = `${ROOT.startsWith("localhost") ? "http" : "https"}://${ROOT}`;

export default function NotFound() {
  return (
    <main className="relative flex min-h-screen flex-col overflow-hidden px-5 py-8 sm:px-8 lg:px-12">
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-40 -right-32 h-[30rem] w-[30rem] rounded-full bg-sun/90"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-20 -right-8 h-[18rem] w-[18rem] rounded-full bg-brand"
      />

      <header className="relative z-10">
        <a href={MAIN} aria-label="Let's Build Today home" className="inline-block">
          <Logo />
        </a>
      </header>

      <div className="relative z-10 my-auto max-w-3xl py-20">
        <p className="eyebrow text-brand">Error 404</p>
        <h1 className="mt-5 font-heading text-[clamp(3rem,9vw,7.2rem)] font-extrabold leading-[0.92] tracking-[-0.045em]">
          This page took a wrong turn.
        </h1>
        <p className="mt-7 max-w-lg text-lg leading-relaxed text-muted sm:text-xl">
          The page you are looking for does not exist, or it has moved.
        </p>
        <a
          href={MAIN}
          className="mt-9 inline-flex rounded-full bg-brand px-7 py-3.5 text-[15px] font-bold text-white shadow-[0_10px_30px_-10px_rgba(226,89,15,0.7)] transition-colors hover:bg-brand-dark"
        >
          Back to the main site
        </a>
      </div>
    </main>
  );
}