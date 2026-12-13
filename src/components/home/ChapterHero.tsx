"use client";

import { motion, useReducedMotion } from "framer-motion";
import Button from "@/components/ui/Button";

type Props = {
  eyebrow: string;
  lines: string[];
  description: string | null;
  logoUrl: string | null;
  initials: string;
  cta: { href: string; label: string } | null;
  closedNote: string;
};

const EASE = [0.22, 1, 0.36, 1] as const;

export default function ChapterHero({
  eyebrow,
  lines,
  description,
  logoUrl,
  initials,
  cta,
  closedNote,
}: Props) {
  const reduce = useReducedMotion();

  const fadeUp = (delay: number) => ({
    initial: reduce ? false : { opacity: 0, y: 26 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.8, delay, ease: EASE },
  });

  const last = lines.length - 1;

  return (
    <section className="relative overflow-hidden px-5 pb-24 pt-16 sm:px-8 lg:px-12 lg:pb-32 lg:pt-24">
      {/* poster-style orange circles */}
      <motion.span
        aria-hidden="true"
        className="pointer-events-none absolute -right-40 -top-44 h-[30rem] w-[30rem] rounded-full bg-sun"
        initial={reduce ? false : { scale: 0.7, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 1.4, ease: EASE }}
      />

      <div className="relative mx-auto grid max-w-[1400px] items-center gap-14 lg:grid-cols-[1.1fr_0.9fr]">
        {/* Text */}
        <div className="relative z-10">
          <motion.p {...fadeUp(0.05)} className="eyebrow text-brand">
            {eyebrow}
          </motion.p>

          <h1 className="mt-6 font-heading text-[clamp(3rem,8.4vw,7.4rem)] font-extrabold leading-[0.92] tracking-[-0.045em]">
            {lines.map((line, i) => (
              <span
                key={i}
                className="block overflow-hidden pb-[0.12em] -mb-[0.12em]"
              >
                <motion.span
                  className={`block ${i === last ? "text-brand" : ""}`}
                  initial={reduce ? false : { y: "110%" }}
                  animate={{ y: 0 }}
                  transition={{ duration: 1.1, delay: 0.2 + i * 0.14, ease: EASE }}
                >
                  {line}
                </motion.span>
              </span>
            ))}
          </h1>

          {description && (
            <motion.p
              {...fadeUp(0.2 + lines.length * 0.14 + 0.35)}
              className="mt-8 max-w-xl text-lg leading-relaxed text-muted sm:text-xl"
            >
              {description}
            </motion.p>
          )}

          <motion.div
            {...fadeUp(0.2 + lines.length * 0.14 + 0.55)}
            className="mt-9"
          >
            {cta ? (
              <Button href={cta.href} arrow>
                {cta.label}
              </Button>
            ) : (
              <span className="inline-flex rounded-full bg-foreground px-7 py-4 text-sm font-bold uppercase tracking-[0.2em] text-white">
                {closedNote}
              </span>
            )}
          </motion.div>
        </div>

        {/* Badge */}
        <div className="relative mx-auto aspect-square w-full max-w-[460px]">
          <motion.span
            aria-hidden="true"
            className="absolute -bottom-6 -right-6 h-[62%] w-[62%] rounded-full bg-brand"
            initial={reduce ? false : { scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 1.2, delay: 0.5, ease: EASE }}
          />
          <motion.div
            className="absolute inset-0 flex items-center justify-center"
            initial={reduce ? false : { opacity: 0, scale: 0.88, y: 30 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 1.1, delay: 0.35, ease: EASE }}
          >
            <motion.div
              className="h-full w-full"
              animate={reduce ? undefined : { y: [0, -12, 0] }}
              transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
            >
              {logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={logoUrl}
                  alt={`${eyebrow} logo`}
                  className="h-full w-full object-contain drop-shadow-[0_30px_40px_rgba(15,56,58,0.3)]"
                />
              ) : (
                <span className="flex h-full w-full items-center justify-center rounded-full bg-foreground font-heading text-7xl font-extrabold text-white">
                  {initials}
                </span>
              )}
            </motion.div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}