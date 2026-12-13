"use client";

import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from "framer-motion";

type Props = { vision: string; mission: string };

const EASE = [0.22, 1, 0.36, 1] as const;

function TiltCard({
  children,
  className,
  delay,
}: {
  children: React.ReactNode;
  className: string;
  delay: number;
}) {
  const reduce = useReducedMotion();

  // pointer position inside the card: 0..1
  const px = useMotionValue(0.5);
  const py = useMotionValue(0.5);
  const rotateX = useSpring(useTransform(py, [0, 1], [6, -6]), {
    stiffness: 150,
    damping: 18,
  });
  const rotateY = useSpring(useTransform(px, [0, 1], [-6, 6]), {
    stiffness: 150,
    damping: 18,
  });

  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (reduce || e.pointerType !== "mouse") return;
    const r = e.currentTarget.getBoundingClientRect();
    px.set((e.clientX - r.left) / r.width);
    py.set((e.clientY - r.top) / r.height);
  };
  const onLeave = () => {
    px.set(0.5);
    py.set(0.5);
  };

  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, y: 70 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-90px" }}
      transition={{ duration: 1, delay, ease: EASE }}
      style={{ perspective: 1000 }}
    >
      <motion.div
        onPointerMove={onMove}
        onPointerLeave={onLeave}
        style={
          reduce ? undefined : { rotateX, rotateY, transformStyle: "preserve-3d" }
        }
        whileHover={reduce ? undefined : { y: -6 }}
        transition={{ type: "spring", stiffness: 220, damping: 20 }}
        className={className}
      >
        {children}
      </motion.div>
    </motion.div>
  );
}

export default function VisionMission({ vision, mission }: Props) {
  return (
    // z-30: sits above the ribbon so the text stays readable
    <section className="relative z-30 px-5 pb-28 sm:px-8 lg:px-12 lg:pb-40">
      <div className="mx-auto max-w-[1400px]">
        <p className="eyebrow mb-8 text-brand">Vision &amp; Mission</p>

        <div className="grid gap-6 md:grid-cols-2 lg:gap-8">
          {/* Vision */}
          <TiltCard
            delay={0}
            className="relative min-h-[340px] overflow-hidden rounded-[2rem] border border-line bg-card p-8 shadow-[0_30px_60px_-30px_rgba(15,56,58,0.35)] sm:p-12"
          >
            <span
              aria-hidden="true"
              className="absolute -right-14 -top-14 h-44 w-44 rounded-full bg-sun/90"
            />
            <span
              aria-hidden="true"
              className="absolute -right-6 -top-6 h-28 w-28 rounded-full bg-brand"
            />
            <svg
              className="relative h-9 w-9 text-brand"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
              <circle cx="12" cy="12" r="3" />
            </svg>
            <h2 className="relative mt-6 font-heading text-3xl font-extrabold sm:text-4xl">
              Our Vision
            </h2>
            <p className="relative mt-5 max-w-xl text-lg leading-relaxed text-muted sm:text-xl">
              {vision}
            </p>
          </TiltCard>

          {/* Mission */}
          <TiltCard
            delay={0.12}
            className="relative min-h-[340px] overflow-hidden rounded-[2rem] bg-foreground p-8 text-white shadow-[0_30px_60px_-30px_rgba(15,56,58,0.6)] sm:p-12"
          >
            <span
              aria-hidden="true"
              className="absolute -bottom-20 -right-16 h-56 w-56 rounded-full bg-sun/90"
            />
            <span
              aria-hidden="true"
              className="absolute -bottom-10 -right-6 h-36 w-36 rounded-full bg-brand"
            />
            <svg
              className="relative h-9 w-9 text-sun"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M5 21V4" />
              <path d="M5 4h12l-2 4 2 4H5" />
            </svg>
            <h2 className="relative mt-6 font-heading text-3xl font-extrabold sm:text-4xl">
              Our Mission
            </h2>
            <p className="relative mt-5 max-w-xl text-lg leading-relaxed text-white/80 sm:text-xl">
              {mission}
            </p>
          </TiltCard>
        </div>
      </div>
    </section>
  );
}