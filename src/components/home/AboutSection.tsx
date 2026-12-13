"use client";

import { useLayoutEffect, useRef } from "react";
import Image from "next/image";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Button from "@/components/ui/Button";

type Props = {
  eyebrow: string;
  heading: string;
  body: string;
  body2: string;
};

export default function AboutSection({ eyebrow, heading, body, body2 }: Props) {
  const root = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const el = root.current;
    if (!el) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return; // content is fully visible by default

    const ctx = gsap.context(() => {
      // 1) heading: word-by-word mask reveal
      gsap.from("[data-word]", {
        yPercent: 115,
        duration: 1.1,
        ease: "expo.out",
        stagger: 0.07,
        scrollTrigger: { trigger: "[data-heading]", start: "top 85%", once: true },
      });

      // 2) orange rule draws downward
      gsap.from("[data-rule]", {
        scaleY: 0,
        transformOrigin: "top center",
        duration: 1.3,
        ease: "power3.inOut",
        scrollTrigger: { trigger: "[data-rule]", start: "top 85%", once: true },
      });

      // 3) supporting text fades up in sequence
      gsap.from("[data-fade]", {
        opacity: 0,
        y: 32,
        duration: 0.9,
        ease: "power3.out",
        stagger: 0.12,
        scrollTrigger: { trigger: "[data-heading]", start: "top 85%", once: true },
      });

      // 4) big image expands from a small window to full width, scrubbed by scroll
      const expandTrigger = {
        trigger: "[data-expand]",
        start: "top 92%",
        end: "top 22%",
        scrub: 0.8,
      };
      gsap.fromTo(
        "[data-expand]",
        { clipPath: "inset(24% 26% 24% 26% round 2.4rem)" },
        {
          clipPath: "inset(0% 0% 0% 0% round 2rem)",
          ease: "none",
          scrollTrigger: expandTrigger,
        }
      );
      gsap.fromTo(
        "[data-expand-img]",
        { scale: 1.4 },
        { scale: 1, ease: "none", scrollTrigger: expandTrigger }
      );

      // 5) two small cards move at different speeds (layered depth)
      gsap.to("[data-float='a']", {
        yPercent: -22,
        ease: "none",
        scrollTrigger: {
          trigger: el,
          start: "top bottom",
          end: "bottom top",
          scrub: true,
        },
      });
      gsap.to("[data-float='b']", {
        yPercent: 16,
        ease: "none",
        scrollTrigger: {
          trigger: el,
          start: "top bottom",
          end: "bottom top",
          scrub: true,
        },
      });
    }, el);

    return () => ctx.revert();
  }, []);

  return (
    // z-30: sits above the ribbon, so the ribbon weaves behind the content
    <section
      ref={root}
      className="relative z-30 px-5 py-28 sm:px-8 lg:px-12 lg:py-40"
    >
      <div className="mx-auto max-w-[1400px]">
        <div className="grid items-start gap-12 lg:grid-cols-2 lg:gap-24">
          {/* Left: label + heading */}
          <div>
            <p data-fade className="eyebrow text-brand">
              {eyebrow}
            </p>
            <h2
              data-heading
              className="relative mt-5 font-heading text-[clamp(2.6rem,6vw,5.2rem)] font-extrabold leading-[0.95] tracking-[-0.04em]"
            >
              {heading.split(" ").map((word, i) => (
                <span
                  key={i}
                  className="mr-[0.22em] inline-block overflow-hidden pb-[0.14em] -mb-[0.14em] align-bottom"
                >
                  <span data-word className="inline-block will-change-transform">
                    {word}
                  </span>
                </span>
              ))}
              <svg
                aria-hidden="true"
                className="absolute -right-2 -top-3 hidden h-10 w-10 sm:block"
                viewBox="0 0 40 40"
                fill="none"
              >
                <path
                  d="M8 30L20 8"
                  stroke="#f26b1d"
                  strokeWidth="4"
                  strokeLinecap="round"
                />
                <path
                  d="M20 34L34 22"
                  stroke="#f26b1d"
                  strokeWidth="4"
                  strokeLinecap="round"
                />
              </svg>
            </h2>
          </div>

          {/* Right: rule + text */}
          <div className="flex gap-6">
            <span
              data-rule
              className="w-[3px] shrink-0 rounded-full bg-brand"
              aria-hidden="true"
            />
            <div className="space-y-5 text-lg leading-relaxed text-muted sm:text-xl">
              <p data-fade>{body}</p>
              <p data-fade>{body2}</p>
              <div data-fade className="pt-2">
                <Button href="/about" arrow>
                  Know More About Us
                </Button>
              </div>
            </div>
          </div>
        </div>

        {/* Images: big one expands on scroll, two small ones float */}
        <div className="relative mt-20 lg:mt-28">
          <div
            data-expand
            className="relative aspect-[16/10] w-full overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#ece6df] to-[#cdc3b7] sm:aspect-[16/8]"
          >
            <div data-expand-img className="absolute inset-0">
              <Image
                src="/images/hero-event.jpg"
                alt="Young people at a community event"
                fill
                sizes="(min-width: 1400px) 1300px, 92vw"
                className="object-cover grayscale contrast-110"
              />
            </div>
          </div>

          <div
            data-float="a"
            className="absolute -left-3 -top-14 hidden w-[17%] rotate-[-4deg] lg:block"
            aria-hidden="true"
          >
            <div className="rounded-[1.5rem] bg-white p-[5px] shadow-[0_30px_60px_-20px_rgba(60,35,10,0.45)]">
              <div className="relative aspect-[4/5] overflow-hidden rounded-[1.2rem] bg-gradient-to-br from-[#ece6df] to-[#cdc3b7]">
                <Image
                  src="/images/hero-portrait.jpg"
                  alt=""
                  fill
                  sizes="18vw"
                  className="object-cover grayscale contrast-110"
                />
              </div>
            </div>
          </div>

          <div
            data-float="b"
            className="absolute -bottom-16 -right-3 hidden w-[15%] rotate-[5deg] lg:block"
            aria-hidden="true"
          >
            <div className="rounded-[1.5rem] bg-white p-[5px] shadow-[0_30px_60px_-20px_rgba(60,35,10,0.45)]">
              <div className="relative aspect-[4/5] overflow-hidden rounded-[1.2rem] bg-gradient-to-br from-[#ece6df] to-[#cdc3b7]">
                <Image
                  src="/images/hero-side.jpg"
                  alt=""
                  fill
                  sizes="16vw"
                  className="object-cover grayscale contrast-110"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}