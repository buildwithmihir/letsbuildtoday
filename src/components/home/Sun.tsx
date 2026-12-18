"use client";

import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";

type Pointer = { x: number; y: number };

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

// Soft watercolor-style orange texture, so the rotation is actually visible
function makeTexture() {
  const W = 1024;
  const H = 512;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  const rand = seeded(42);

  const base = ctx.createLinearGradient(0, 0, 0, H);
  base.addColorStop(0, "#ffd2a6");
  base.addColorStop(0.5, "#fb9d50");
  base.addColorStop(1, "#f26b1d");
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, W, H);

  for (let i = 0; i < 46; i++) {
    const x = rand() * W;
    const y = rand() * H;
    const r = 50 + rand() * 130;
    const light = rand() > 0.45;
    for (const dx of [-W, 0, W]) {
      const g = ctx.createRadialGradient(x + dx, y, 0, x + dx, y, r);
      g.addColorStop(
        0,
        light ? "rgba(255,236,214,0.6)" : "rgba(212,84,10,0.3)"
      );
      g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = g;
      ctx.fillRect(x + dx - r, y - r, r * 2, r * 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

function Ball({
  pointer,
  reduce,
}: {
  pointer: React.RefObject<Pointer>;
  reduce: boolean;
}) {
  const mesh = useRef<THREE.Mesh>(null);
  const map = useMemo(() => makeTexture(), []);

  useEffect(() => () => map.dispose(), [map]);

  useFrame((state, delta) => {
    const m = mesh.current;
    if (!m) return;
    if (!reduce) {
      m.rotation.y += delta * 0.12; // gentle rotation
      // breathing
      const s = 1 + Math.sin(state.clock.elapsedTime * 0.8) * 0.015;
      m.scale.setScalar(s);
    }
    const p = pointer.current;
    // smooth, frame-rate independent mouse follow
    const k = 1 - Math.exp(-delta * 3);
    m.rotation.x = THREE.MathUtils.lerp(m.rotation.x, p.y * 0.25, k);
    m.position.x = THREE.MathUtils.lerp(m.position.x, p.x * 0.2, k);
    m.position.y = THREE.MathUtils.lerp(m.position.y, -p.y * 0.12, k);
  });

  return (
    <mesh ref={mesh}>
      <sphereGeometry args={[1.3, 64, 64]} />
      <meshStandardMaterial
        map={map}
        roughness={0.55}
        metalness={0.05}
        emissive="#ff8a3d"
        emissiveIntensity={0.14}
      />
    </mesh>
  );
}

export default function Sun() {
  const pointer = useRef<Pointer>({ x: 0, y: 0 });
  const reduce =
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  useEffect(() => {
    if (reduce) return;
    if (!window.matchMedia("(pointer: fine)").matches) return;
    const onMove = (e: PointerEvent) => {
      pointer.current = {
        x: (e.clientX / window.innerWidth) * 2 - 1,
        y: (e.clientY / window.innerHeight) * 2 - 1,
      };
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, [reduce]);

  return (
    <Canvas
      flat
      dpr={[1, 1.5]}
      camera={{ position: [0, 0, 5], fov: 35 }}
      gl={{ alpha: true, antialias: true }}
      style={{ background: "transparent", pointerEvents: "none" }}
    >
      <ambientLight intensity={1.1} />
      <directionalLight position={[3, 3, 4]} intensity={2.2} />
      <pointLight position={[-3, -2, 3]} intensity={12} color="#ffb070" />
      <pointLight position={[2.5, 2.5, -2]} intensity={9} color="#ffe2c4" />
      <Ball pointer={pointer} reduce={reduce} />
    </Canvas>
  );
}