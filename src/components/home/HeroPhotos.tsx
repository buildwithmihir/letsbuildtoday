"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  type MotionValue,
} from "framer-motion";

type CardDef = {
  src: string;
  alt: string;
  pos: string;
  ratio: string;
  rotate: number;
  depth: number;
  scroll: number;
  floatY: number;
  duration: number;
  delay: number;
  priority?: boolean;
  sizes: string;
};

const CARDS: CardDef[] = [
  {
    src: "/images/hero-main.jpg",
    alt: "Young people standing together at sunset",
    pos: "left-0 top-[14%] w-[72%]",
    ratio: "aspect-[4/3]",
    rotate: -5,
    depth: 30,
    scroll: -40,
    floatY: -10,
    duration: 7,
    delay: 0.7,
    priority: true,
    sizes: "(min-width: 1024px) 40vw, 90vw",
  },
  {
    src: "/images/hero-portrait.jpg",
    alt: "A young woman smiling and looking up",
    pos: "right-0 top-0 w-[30%]",
    ratio: "aspect-[4/5]",
    rotate: 4,
    depth: 90,
    scroll: -90,
    floatY: -14,
    duration: 6,
    delay: 0.85,
    sizes: "(min-width: 1024px) 18vw, 30vw",
  },
  {
    src: "/images/hero-event.jpg",
    alt: "Audience at a youth event",
    pos: "left-[24%] bottom-0 w-[46%]",
    ratio: "aspect-[16/10]",
    rotate: -3,
    depth: 60,
    scroll: 50,
    floatY: 9,
    duration: 8,
    delay: 1,
    sizes: "(min-width: 1024px) 24vw, 46vw",
  },
  {
    src: "/images/hero-side.jpg",
    alt: "A young man looking into the distance",
    pos: "right-[3%] bottom-[10%] w-[27%]",
    ratio: "aspect-[4/5]",
    rotate: 6,
    depth: 120,
    scroll: 80,
    floatY: -8,
    duration: 6.5,
    delay: 1.15,
    sizes: "(min-width: 1024px) 16vw, 27vw",
  },
];

const preserve3d = { transformStyle: "preserve-3d" as const };
const EASE = [0.22, 1, 0.36, 1] as const;

function Card({
  def,
  sx,
  sy,
  scrollY,
  reduce,
}: {
  def: CardDef;
  sx: MotionValue<number>;
  sy: MotionValue<number>;
  scrollY: MotionValue<number>;
  reduce: boolean;
}) {
  const [failed, setFailed] = useState(false);

  // Global mouse parallax (deeper cards move more)
  const x = useTransform(sx, (v) => v * def.depth * -0.5);
  const y = useTransform(sy, (v) => v * def.depth * -0.5);
  const drift = useTransform(scrollY, [0, 800], [0, def.scroll]);

  // Local hover: tilt + glare that follows the cursor on this card
  const lx = useMotionValue(0.5);
  const ly = useMotionValue(0.5);
  const rotX = useSpring(useTransform(ly, [0, 1], [9, -9]), {
    stiffness: 160,
    damping: 18,
  });
  const rotY = useSpring(useTransform(lx, [0, 1], [-9, 9]), {
    stiffness: 160,
    damping: 18,
  });
  const gx = useTransform(lx, (v) => `${v * 100}%`);
  const gy = useTransform(ly, (v) => `${v * 100}%`);
  const glare = useMotionTemplate`radial-gradient(circle at ${gx} ${gy}, rgba(255,255,255,0.5), rgba(255,255,255,0) 55%)`;
  const glareOpacity = useSpring(0, { stiffness: 120, damping: 20 });

  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (reduce || e.pointerType !== "mouse") return;
    const r = e.currentTarget.getBoundingClientRect();
    lx.set((e.clientX - r.left) / r.width);
    ly.set((e.clientY - r.top) / r.height);
  };
  const onEnter = () => glareOpacity.set(1);
  const onLeave = () => {
    lx.set(0.5);
    ly.set(0.5);
    glareOpacity.set(0);
  };

  return (
    // Layer 1: entrance (3D flip-in)
    <motion.div
      className={`absolute ${def.pos}`}
      style={preserve3d}
      initial={
        reduce ? false : { opacity: 0, scale: 0.92, y: 70, rotateX: -18 }
      }
      animate={{ opacity: 1, scale: 1, y: 0, rotateX: 0 }}
      transition={{ duration: 1.3, delay: def.delay, ease: EASE }}
    >
      {/* Layer 2: scroll parallax */}
      <motion.div style={reduce ? preserve3d : { ...preserve3d, y: drift }}>
        {/* Layer 3: continuous floating + tiny wobble */}
        <motion.div
          style={preserve3d}
          animate={
            reduce
              ? undefined
              : {
                  y: [0, def.floatY, 0],
                  rotate: [0, def.rotate > 0 ? -1.2 : 1.2, 0],
                }
          }
          transition={{
            duration: def.duration,
            repeat: Infinity,
            ease: "easeInOut",
            delay: def.delay,
          }}
        >
          {/* Layer 4: mouse parallax + depth (Z) + static tilt */}
          <motion.div
            style={{
              ...(reduce ? {} : { x, y }),
              z: def.depth,
              rotate: def.rotate,
            }}
          >
            {/* Layer 5: hover tilt, lift and glare */}
            <motion.div
              onPointerMove={onMove}
              onPointerEnter={onEnter}
              onPointerLeave={onLeave}
              whileHover={reduce ? undefined : { scale: 1.05 }}
              transition={{ type: "spring", stiffness: 220, damping: 20 }}
              style={
                reduce
                  ? undefined
                  : { rotateX: rotX, rotateY: rotY, transformPerspective: 900 }
              }
              className="rounded-[1.7rem] bg-white p-[5px] shadow-[0_30px_60px_-20px_rgba(60,35,10,0.45)] transition-shadow duration-500 hover:shadow-[0_45px_80px_-20px_rgba(242,107,29,0.45)]"
            >
              <motion.div
                className={`relative ${def.ratio} overflow-hidden rounded-[1.35rem] bg-gradient-to-br from-[#ece6df] to-[#cdc3b7]`}
                initial={
                  reduce
                    ? false
                    : { clipPath: "inset(100% 0% 0% 0% round 1.35rem)" }
                }
                animate={{ clipPath: "inset(0% 0% 0% 0% round 1.35rem)" }}
                transition={{
                  duration: 1.2,
                  delay: def.delay + 0.1,
                  ease: EASE,
                }}
              >
                {!failed && (
                  <motion.div
                    className="absolute inset-0"
                    initial={reduce ? false : { scale: 1.3 }}
                    animate={{ scale: 1 }}
                    transition={{
                      duration: 1.8,
                      delay: def.delay + 0.1,
                      ease: EASE,
                    }}
                  >
                    <Image
                      src={def.src}
                      alt={def.alt}
                      fill
                      sizes={def.sizes}
                      priority={def.priority}
                      className="object-cover grayscale contrast-110"
                      onError={() => setFailed(true)}
                    />
                  </motion.div>
                )}
                {/* glare overlay */}
                {!reduce && (
                  <motion.div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 mix-blend-soft-light"
                    style={{ background: glare, opacity: glareOpacity }}
                  />
                )}
              </motion.div>
            </motion.div>
          </motion.div>
        </motion.div>
      </motion.div>
    </motion.div>
  );
}

export default function HeroPhotos() {
  const reduce = useReducedMotion() ?? false;

  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const sx = useSpring(mx, { stiffness: 55, damping: 20, mass: 0.7 });
  const sy = useSpring(my, { stiffness: 55, damping: 20, mass: 0.7 });
  const { scrollY } = useScroll();

  const rotateY = useTransform(sx, [-0.5, 0.5], [-9, 9]);
  const rotateX = useTransform(sy, [-0.5, 0.5], [7, -7]);

  useEffect(() => {
    if (reduce) return;
    if (!window.matchMedia("(pointer: fine)").matches) return;

    const onMove = (e: PointerEvent) => {
      mx.set(e.clientX / window.innerWidth - 0.5);
      my.set(e.clientY / window.innerHeight - 0.5);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, [reduce, mx, my]);

  return (
    <div className="absolute inset-0 z-10" style={{ perspective: 1200 }}>
      <motion.div
        className="relative h-full w-full"
        style={reduce ? preserve3d : { ...preserve3d, rotateX, rotateY }}
      >
        {CARDS.map((def) => (
          <Card
            key={def.src}
            def={def}
            sx={sx}
            sy={sy}
            scrollY={scrollY}
            reduce={reduce}
          />
        ))}
      </motion.div>
    </div>
  );
}