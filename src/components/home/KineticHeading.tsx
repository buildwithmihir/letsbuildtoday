"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";

gsap.config({ force3D: true });

function Word({ text }: { text: string }) {
  return (
    <span className="inline-block overflow-hidden pb-[0.16em] -mb-[0.16em] pr-[0.04em] align-bottom">
      {text.split("").map((ch, i) => (
        <span
          key={i}
          data-char
          aria-hidden="true"
          className="inline-block will-change-transform"
          style={{ opacity: 0 }}
        >
          {ch}
        </span>
      ))}
    </span>
  );
}

export default function KineticHeading() {
  const scope = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const root = scope.current;
    if (!root) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let ctx: gsap.Context | undefined;
    let cancelled = false;

    const start = () => {
      if (cancelled) return;

      ctx = gsap.context(() => {
        const chars = gsap.utils.toArray<HTMLElement>("[data-char]");
        const sparks = gsap.utils.toArray<SVGElement>("[data-spark]");
        const underline = "[data-underline]";

        if (reduce) {
          gsap.set(chars, { opacity: 1, yPercent: 0 });
          gsap.set(underline, { strokeDashoffset: 0 });
          gsap.set(sparks, { opacity: 1 });
          return;
        }

        // GSAP alone controls the position (no inline transform in the markup)
        gsap.set(chars, { yPercent: 115, opacity: 0 });

        const tl = gsap.timeline({ delay: 0.1 });
        tl.to(chars, {
          yPercent: 0,
          opacity: 1,
          duration: 1.15,
          ease: "expo.out",
          stagger: 0.04,
        })
          .fromTo(
            underline,
            { strokeDashoffset: 1 },
            { strokeDashoffset: 0, duration: 0.95, ease: "power2.inOut" },
            "-=0.5"
          )
          .fromTo(
            sparks,
            { opacity: 0, scale: 0.4, transformOrigin: "center" },
            {
              opacity: 1,
              scale: 1,
              duration: 0.45,
              stagger: 0.1,
              ease: "back.out(2)",
            },
            "-=0.6"
          );
      }, root);
    };

    // Wait for fonts so letters don't jump mid-animation
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(start);
    } else {
      start();
    }

    return () => {
      cancelled = true;
      ctx?.revert();
    };
  }, []);

  return (
    <h1
      ref={scope}
      aria-label="Let's Build Today"
      className="relative font-heading text-[clamp(3.6rem,9.5vw,8.2rem)] font-extrabold leading-[0.88] tracking-[-0.045em]"
    >
      <span className="relative block">
        <Word text="Let’s" /> <Word text="Build" />
        {/* two little spark strokes, top right of "Build" */}
        <svg
          className="absolute -right-2 -top-1 h-10 w-10 sm:-right-6 sm:h-14 sm:w-14"
          viewBox="0 0 56 56"
          fill="none"
          aria-hidden="true"
        >
          <path
            data-spark
            style={{ opacity: 0 }}
            d="M14 8L22 22"
            stroke="#f26b1d"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <path
            data-spark
            style={{ opacity: 0 }}
            d="M34 24L48 28"
            stroke="#f26b1d"
            strokeWidth="4"
            strokeLinecap="round"
          />
        </svg>
      </span>

      <span className="relative block">
        <span className="relative inline-block">
          <Word text="Today" />
          {/* hand-drawn orange underline */}
          <svg
            className="pointer-events-none absolute -bottom-[0.1em] left-[8%] w-[88%]"
            viewBox="0 0 400 40"
            fill="none"
            aria-hidden="true"
          >
            <path
              data-underline
              pathLength={1}
              style={{ strokeDasharray: 1, strokeDashoffset: 1 }}
              d="M6 30 C 70 14, 130 34, 190 22 L 205 28 L 232 14 C 300 18, 350 8, 394 16"
              stroke="#f26b1d"
              strokeWidth="9"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>
      </span>
    </h1>
  );
}