"use client";

import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from "framer-motion";
import Button from "@/components/ui/Button";

export type ChapterCardData = {
  id: string;
  slug: string;
  name: string;
  level: "national" | "state" | "district" | "city";
  state: string | null;
  city: string | null;
  description: string | null;
  image_url: string | null;
  href: string;
};

type Props = {
  chapters: ChapterCardData[];
  heading: string;
  intro?: string;
  pageMode?: boolean; // true on the /chapters page (h1 + space for the navbar)
  showViewAll?: boolean;
};

const LEVEL_LABEL: Record<ChapterCardData["level"], string> = {
  national: "National Chapter",
  state: "State Chapter",
  district: "District Chapter",
  city: "City Chapter",
};

const EASE = [0.22, 1, 0.36, 1] as const;

function ChapterCard({
  chapter,
  index,
}: {
  chapter: ChapterCardData;
  index: number;
}) {
  const reduce = useReducedMotion();

  const px = useMotionValue(0.5);
  const py = useMotionValue(0.5);
  const rotateX = useSpring(useTransform(py, [0, 1], [7, -7]), {
    stiffness: 150,
    damping: 18,
  });
  const rotateY = useSpring(useTransform(px, [0, 1], [-7, 7]), {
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

  const location =
    [chapter.city, chapter.state].filter(Boolean).join(", ") || "India";
  const initials = chapter.name.trim().slice(0, 2).toUpperCase();

  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, y: 60 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-70px" }}
      transition={{ duration: 0.9, delay: (index % 3) * 0.1, ease: EASE }}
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
        className="flex h-full flex-col overflow-hidden rounded-[1.8rem] border border-line bg-card p-3 shadow-[0_30px_60px_-35px_rgba(15,56,58,0.4)]"
      >
        {/* Logo / image */}
        <div className="relative aspect-[5/4] overflow-hidden rounded-[1.4rem] bg-gradient-to-br from-[#f6efe6] to-[#e8dccd]">
          {chapter.image_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={chapter.image_url}
              alt={`${chapter.name} logo`}
              loading="lazy"
              className="absolute inset-0 h-full w-full object-contain p-6"
            />
          ) : (
            <span className="absolute inset-0 flex items-center justify-center">
              <span className="flex h-24 w-24 items-center justify-center rounded-full bg-foreground font-heading text-3xl font-extrabold text-white">
                {initials}
              </span>
            </span>
          )}
          <span className="absolute left-3 top-3 rounded-full bg-white/90 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-foreground">
            {LEVEL_LABEL[chapter.level]}
          </span>
        </div>

        {/* Text */}
        <div className="flex flex-1 flex-col p-5 pb-4">
          <h3 className="font-heading text-2xl font-extrabold">{chapter.name}</h3>
          <p className="mt-2 flex items-center gap-1.5 text-sm font-semibold text-brand">
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11Z" />
              <circle cx="12" cy="10" r="2.5" />
            </svg>
            {location}
          </p>
          {chapter.description && (
            <p className="mt-3 line-clamp-3 text-[15px] leading-relaxed text-muted">
              {chapter.description}
            </p>
          )}
          <div className="mt-auto pt-6">
            <Button href={chapter.href} variant="outline" arrow>
              Explore Chapter
            </Button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

export default function ChaptersSection({
  chapters,
  heading,
  intro,
  pageMode = false,
  showViewAll = false,
}: Props) {
  const Heading = pageMode ? "h1" : "h2";

  return (
    // z-30: sits above the ribbon so the cards stay readable
    <section
      className={`relative z-30 px-5 sm:px-8 lg:px-12 ${
        pageMode ? "pb-28 pt-36 lg:pt-44" : "pb-28 lg:pb-40"
      }`}
    >
      <div className="mx-auto max-w-[1400px]">
        <div className="mb-12 flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl">
            <p className="eyebrow text-brand">Chapters</p>
            <Heading className="mt-4 font-heading text-[clamp(2.4rem,5.5vw,4.6rem)] font-extrabold leading-[0.98] tracking-[-0.04em]">
              {heading}
            </Heading>
            {intro && (
              <p className="mt-5 text-lg leading-relaxed text-muted">{intro}</p>
            )}
          </div>
          {showViewAll && (
            <Button href="/chapters" variant="outline" arrow>
              View All Chapters
            </Button>
          )}
        </div>

        {chapters.length === 0 ? (
          <div className="rounded-[1.8rem] border border-dashed border-line bg-card/60 px-6 py-16 text-center">
            <p className="font-heading text-xl font-bold">
              Chapters will appear here soon.
            </p>
            <p className="mt-2 text-muted">
              New chapters are added as soon as they are officially approved.
            </p>
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 lg:gap-8">
            {chapters.map((chapter, i) => (
              <ChapterCard key={chapter.id} chapter={chapter} index={i} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}