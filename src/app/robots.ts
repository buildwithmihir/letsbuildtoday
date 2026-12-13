import type { MetadataRoute } from "next";
import { headers } from "next/headers";

const ROOT = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "localhost:3000";
const PROTOCOL = ROOT.startsWith("localhost") ? "http" : "https";

export default async function robots(): Promise<MetadataRoute.Robots> {
  const raw = ((await headers()).get("host") ?? ROOT).toLowerCase();
  // only trust hosts that belong to us
  const host = raw === ROOT || raw.endsWith(`.${ROOT}`) ? raw : ROOT;

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        // the admin panel and the API must never be indexed
        disallow: ["/admin", "/api/"],
      },
    ],
    sitemap: `${PROTOCOL}://${host}/sitemap.xml`,
  };
}