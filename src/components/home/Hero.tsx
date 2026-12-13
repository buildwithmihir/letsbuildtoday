"use client";

import { useRef } from "react";
import dynamic from "next/dynamic";
import {
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
} from "framer-motion";
import KineticHeading from "@/components/home/KineticHeading";
import HeroPhotos from "@/components/home/HeroPhotos";
import Button from "@/components/ui/Button";

// Three.js only loads in the browser, after the page is already visible
const Sun = dynamic(() => import("@/components/home/Sun"), { ssr: false });

const EASE = [0.22, 1, 0.36, 1] as const;

export default function Hero() {
  const reduce = useReducedMotion();
  const section = useRef<HTMLElement>(null);

  // Scroll exit: text drifts up and fades, sun grows slightly and lifts
  const { scrollYProgress } = useScroll({
    target: section,
    offset: ["start start", "end start"],
  });
  const textY = useTransform(scrollYProgress, [0, 1], [0, -90]);
  const textOpacity = useTransform(scrollYProgress, [0, 0.65], [1, 0]);
  const sunY = useTransform(scrollYProgress, [0, 1], [0, -60]);
  const sunScale = useTransform(scrollYProgress, [0, 1], [1, 1.18]);

  const fadeUp = (delay: number) => ({
    initial: reduce ? false : { opacity: 0, y: 28 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.8, delay, ease: EASE },
  });

  return (
    <section
      ref={section}
      className="relative min-h-[100svh] overflow-hidden px-5 pb-24 pt-32 sm:px-8 lg:px-12 lg:pt-36"
    >
      {/* Ambient blurred glows (slow drift, depth feel) */}
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute -left-32 top-1/3 h-[420px] w-[420px] rounded-full bg-brand/15 blur-3xl"
        animate={reduce ? undefined : { x: [0, 60, 0], y: [0, -40, 0] }}
        transition={{ duration: 16, repeat: Infinity, ease: "easeInOut" }}
      />
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 bottom-0 h-[380px] w-[380px] rounded-full bg-brand-soft/60 blur-3xl"
        animate={reduce ? undefined : { x: [0, -50, 0], y: [0, 40, 0] }}
        transition={{ duration: 19, repeat: Infinity, ease: "easeInOut" }}
      />

      <div className="mx-auto grid max-w-[1400px] items-center gap-14 lg:grid-cols-[1fr_1.15fr]">
        {/* LEFT: text */}
        <motion.div
          className="relative z-10"
          style={reduce ? undefined : { y: textY, opacity: textOpacity }}
        >
          <motion.div {...fadeUp(0.1)} className="mb-8 flex items-center gap-4">
            <span className="eyebrow text-foreground">A Youth-Led Initiative</span>
            <motion.span
              className="h-px w-24 origin-left bg-foreground/70"
              initial={reduce ? false : { scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: 1, delay: 0.4, ease: EASE }}
            />
          </motion.div>

          <KineticHeading />

          <motion.p
            {...fadeUp(1.35)}
            className="mt-10 max-w-lg text-xl leading-relaxed text-muted sm:text-[1.4rem]"
          >
            A platform for young people to collaborate, create and take action
            for a better tomorrow.
          </motion.p>

          <motion.div
            {...fadeUp(1.55)}
            className="mt-9 flex flex-wrap items-center gap-4"
          >
            <Button href="/get-involved" arrow>
              Get Involved
            </Button>
            <Button href="/about" variant="outline">
              <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
                <path d="M3 1.5L12 7L3 12.5V1.5Z" fill="currentColor" />
              </svg>
              Our Story
            </Button>
          </motion.div>
        </motion.div>

        {/* RIGHT: sun + dashed orbit + floating photo cards */}
        <div className="relative min-h-[460px] sm:min-h-[560px] lg:min-h-[620px]">
          {/* dashed orbit arc, draws itself in (like the reference) */}
          <motion.svg
            aria-hidden="true"
            className="pointer-events-none absolute -right-6 -top-10 hidden h-44 w-[70%] lg:block"
            viewBox="0 0 500 160"
            fill="none"
            initial={reduce ? false : { clipPath: "inset(0 100% 0 0)" }}
            animate={{ clipPath: "inset(0 0% 0 0)" }}
            transition={{ duration: 1.8, delay: 1.1, ease: "easeInOut" }}
          >
            <path
              d="M6 120 C 120 20, 330 -10, 494 60"
              stroke="#8a8178"
              strokeWidth="1.6"
              strokeDasharray="7 9"
              strokeLinecap="round"
            />
          </motion.svg>

          {/* Sun with halo */}
          <motion.div
            className="absolute -top-[4%] left-[26%] z-0 aspect-square w-[54%]"
            style={reduce ? undefined : { y: sunY, scale: sunScale }}
            aria-hidden="true"
          >
            <motion.div
              className="absolute -inset-[18%] rounded-full bg-[radial-gradient(circle,rgba(255,150,70,0.38)_0%,rgba(255,150,70,0)_68%)]"
              animate={reduce ? undefined : { scale: [1, 1.07, 1], opacity: [0.85, 1, 0.85] }}
              transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
            />
            <motion.div
              className="absolute inset-0"
              initial={reduce ? false : { opacity: 0, scale: 0.85 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 1.4, delay: 0.4, ease: EASE }}
            >
              <Sun />
            </motion.div>
          </motion.div>

          <HeroPhotos />
        </div>
      </div>

      {/* Scroll hint (decorative) */}
      <motion.div
        {...fadeUp(2)}
        className="pointer-events-none absolute bottom-8 left-1/2 hidden -translate-x-1/2 flex-col items-center gap-2 text-sm font-semibold text-foreground/70 md:flex"
        aria-hidden="true"
      >
        <span className="relative h-9 w-6 rounded-full border-2 border-foreground/70">
          <motion.span
            className="absolute left-1/2 top-1.5 h-1.5 w-0.5 -translate-x-1/2 rounded bg-foreground/70"
            animate={reduce ? undefined : { y: [0, 10, 0], opacity: [1, 0.2, 1] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
          />
        </span>
        Scroll to Explore
      </motion.div>
    </section>
  );
}