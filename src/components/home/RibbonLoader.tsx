"use client";

import dynamic from "next/dynamic";

// Three.js only loads in the browser, after the page is already visible
const Ribbon = dynamic(() => import("@/components/home/Ribbon"), {
  ssr: false,
});

export default function RibbonLoader() {
  return <Ribbon />;
}