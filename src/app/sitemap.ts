import type { MetadataRoute } from "next";
import { headers } from "next/headers";
import { getChapterBySlug } from "@/lib/chapter";

const ROOT = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "localhost:3000";
const PROTOCOL = ROOT.startsWith("localhost") ? "http" : "https";

const MAIN_PAGES: { path: string; priority: number; freq: "weekly" | "monthly" | "yearly" }[] = [
  { path: "", priority: 1, freq: "weekly" },
  { path: "/about", priority: 0.8, freq: "monthly" },
  { path: "/agenda", priority: 0.8, freq: "monthly" },
  { path: "/problems", priority: 0.8, freq: "daily" as "weekly" },
  { path: "/ideas", priority: 0.8, freq: "weekly" },
  { path: "/events", priority: 0.8, freq: "weekly" },
  { path: "/gallery", priority: 0.7, freq: "weekly" },
  { path: "/impact", priority: 0.7, freq: "monthly" },
  { path: "/updates", priority: 0.7, freq: "weekly" },
  { path: "/chapters", priority: 0.8, freq: "weekly" },
  { path: "/partners", priority: 0.6, freq: "monthly" },
  { path: "/contact", priority: 0.6, freq: "yearly" },
  { path: "/get-involved", priority: 0.8, freq: "weekly" },
  { path: "/submit-problem", priority: 0.7, freq: "yearly" },
  { path: "/submit-idea", priority: 0.7, freq: "yearly" },
  { path: "/legal/privacy", priority: 0.3, freq: "yearly" },
  { path: "/legal/terms", priority: 0.3, freq: "yearly" },
];

// Host-aware: bihar.domain.in/sitemap.xml lists the Bihar chapter,
// the main domain lists the main site.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const host = ((await headers()).get("host") ?? ROOT).toLowerCase();
  const now = new Date();

  if (host.endsWith(`.${ROOT}`)) {
    const sub = host.slice(0, -(ROOT.length + 1));
    if (sub && sub !== "www" && !sub.includes(".")) {
      const chapter = await getChapterBySlug(sub);
      if (chapter) {
        return [
          {
            url: `${PROTOCOL}://${host}`,
            lastModified: now,
            changeFrequency: "weekly",
            priority: 1,
          },
        ];
      }
    }
  }

  return MAIN_PAGES.map((p) => ({
    url: `${PROTOCOL}://${ROOT}${p.path}`,
    lastModified: now,
    changeFrequency: p.freq,
    priority: p.priority,
  }));
}