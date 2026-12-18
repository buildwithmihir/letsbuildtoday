"use client";

import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";

const SEG = 260; // smoothness of the ribbon
const HERO_PORTION = 0.34; // share of the path that lives inside the hero
const PATH_END = 3.6; // last y of the base path (in viewport heights)

// Path in screen fractions: [x across width (0..1), y in viewport-heights from page top]
// First 7 points = hero part (enters bottom-left, crosses the photos, exits right edge).
// The rest loops off-screen and winds down through the page.
const PATH: [number, number][] = [
  [-0.08, 0.84],
  [0.08, 0.8],
  [0.26, 0.74],
  [0.46, 0.66],
  [0.64, 0.61],
  [0.8, 0.5],
  [0.94, 0.42],
  [1.1, 0.52],
  [1.16, 0.85],
  [1.06, 1.18],
  [0.72, 1.34],
  [0.34, 1.5],
  [-0.02, 1.72],
  [-0.14, 2.05],
  [0.18, 2.28],
  [0.6, 2.4],
  [1.02, 2.62],
  [1.12, 2.95],
  [0.8, 3.2],
  [0.3, 3.38],
  [-0.1, 3.6],
];

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const easeInOutCubic = (x: number) =>
  x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;

function RibbonMesh({ reduce }: { reduce: boolean }) {
  const group = useRef<THREE.Group>(null);
  const reveal = useRef(0);
  const docH = useRef(1);
  const frame = useRef(0);

  const { geometry, positions } = useMemo(() => {
    const N = SEG + 1;
    const positions = new Float32Array(N * 2 * 3);
    const colors = new Float32Array(N * 2 * 4);
    const index = new Uint16Array(SEG * 6);

    const pale = new THREE.Color("#ffcfa6");
    const mid = new THREE.Color("#ff9a4d");
    const orange = new THREE.Color("#f26b1d");
    const c = new THREE.Color();

    for (let i = 0; i < N; i++) {
      const t = i / SEG;
      // soft three-stop gradient: peach -> warm orange -> vivid orange
      c.copy(pale)
        .lerp(mid, smooth(0.0, 0.22, t))
        .lerp(orange, smooth(0.18, 0.42, t));
      const alpha =
        (0.06 + 0.94 * smooth(0, 0.24, t)) * (1 - smooth(0.9, 1, t));
      for (let k = 0; k < 2; k++) {
        const o = (i * 2 + k) * 4;
        colors[o] = c.r;
        colors[o + 1] = c.g;
        colors[o + 2] = c.b;
        colors[o + 3] = alpha;
      }
    }

    for (let i = 0; i < SEG; i++) {
      const a = i * 2;
      const b = a + 1;
      const cc = a + 2;
      const d = a + 3;
      index.set([a, b, cc, b, d, cc], i * 6);
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 4));
    geometry.setIndex(new THREE.BufferAttribute(index, 1));
    return { geometry, positions };
  }, []);

  useEffect(() => () => geometry.dispose(), [geometry]);

  useFrame((state, delta) => {
    const g = group.current;
    if (!g) return;

    const { width: vw, height: vh } = state.viewport;
    const clock = state.clock.elapsedTime;
    const time = reduce ? 0 : clock;
    const innerH = window.innerHeight;

    // measure the page height now and then (not every frame)
    if (frame.current++ % 30 === 0) {
      docH.current = document.documentElement.scrollHeight;
    }
    const H = docH.current / innerH; // page height in viewport-heights
    const scrollY = window.scrollY;

    // ---- how much of the ribbon is drawn ----
    const intro = reduce ? 1 : easeInOutCubic(clamp((clock - 0.9) / 2.6));
    const maxScroll = Math.max(1, docH.current - innerH);
    const p = clamp(scrollY / maxScroll);
    // Until the page has more sections, the ribbon stays in the hero only.
    const content = clamp(H - 1.8);
    const target = HERO_PORTION + (1 - HERO_PORTION) * clamp(p + 0.1) * content;
    const goal = intro * target;
    reveal.current +=
      (goal - reveal.current) * (reduce ? 1 : 1 - Math.exp(-delta * 4));
    const rv = reveal.current;

    // ---- shape the path ----
    const mapY = (fy: number) =>
      fy <= 1 ? fy : 1 + ((fy - 1) / (PATH_END - 1)) * (Math.max(H, 2) - 1);

    const pts = PATH.map(
      ([fx, fy], i) =>
        new THREE.Vector3(
          (fx - 0.5) * vw + Math.sin(time * 0.5 + i * 1.3) * 0.018 * vw,
          vh / 2 - mapY(fy) * vh + Math.cos(time * 0.42 + i * 0.9) * 0.02 * vh,
          Math.sin(time * 0.35 + i * 1.7) * 0.25
        )
    );
    const curve = new THREE.CatmullRomCurve3(pts, false, "centripetal");
    const line = curve.getPoints(SEG);

    for (let i = 0; i <= SEG; i++) {
      const t = i / SEG;
      const pt = line[i];
      const a = line[Math.max(0, i - 1)];
      const b = line[Math.min(SEG, i + 1)];

      let tx = b.x - a.x;
      let ty = b.y - a.y;
      const len = Math.hypot(tx, ty) || 1;
      tx /= len;
      ty /= len;
      const px = -ty;
      const py = tx;

      // width: wide & soft on the left, thin line mid, gentle swell later
      const wide = 1 - smooth(0, 0.3, t);
      let w =
        vh *
        (0.014 +
          0.018 * (0.5 + 0.5 * Math.sin(t * 11 + time * 0.7)) +
          0.13 * wide * wide);
      w *= smooth(1, 0.94, t); // taper at the far end
      w *= smooth(rv, rv - 0.05, t); // taper at the drawing head

      // gentle twist: enough for depth, not enough to look like plastic
      const tw =
        (Math.sin(t * 14 - time * 0.6) * 0.6 +
          Math.sin(t * 5 + time * 0.3) * 0.25) *
        smooth(0.1, 0.4, t);
      const cs = Math.cos(tw);
      const sn = Math.sin(tw);
      const sx = px * cs;
      const sy = py * cs;
      const sz = sn;

      const o = i * 6;
      positions[o] = pt.x + (sx * w) / 2;
      positions[o + 1] = pt.y + (sy * w) / 2;
      positions[o + 2] = pt.z + (sz * w) / 2;
      positions[o + 3] = pt.x - (sx * w) / 2;
      positions[o + 4] = pt.y - (sy * w) / 2;
      positions[o + 5] = pt.z - (sz * w) / 2;
    }

    geometry.attributes.position.needsUpdate = true;
    geometry.computeVertexNormals();

    // ribbon is attached to the page, so it scrolls with the content
    g.position.y = (scrollY / innerH) * vh;
  });

  return (
    <group ref={group}>
      <mesh geometry={geometry} frustumCulled={false}>
        {/* matte, satin look (no clear-coat, no shiny highlights) */}
        <meshStandardMaterial
          vertexColors
          transparent
          side={THREE.DoubleSide}
          roughness={0.85}
          metalness={0}
        />
      </mesh>
    </group>
  );
}

export default function Ribbon() {
  const reduce =
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-20">
      <Canvas
        flat
        dpr={[1, 1.75]}
        camera={{ position: [0, 0, 5], fov: 35 }}
        gl={{ alpha: true, antialias: true }}
        style={{ background: "transparent", pointerEvents: "none" }}
      >
        <ambientLight intensity={1.7} />
        <directionalLight
          position={[2, 3, 4]}
          intensity={2.0}
          color="#fff1e4"
        />
        <directionalLight
          position={[-3, -1, 3]}
          intensity={0.6}
          color="#ffd9b8"
        />
        <RibbonMesh reduce={reduce} />
      </Canvas>
    </div>
  );
}