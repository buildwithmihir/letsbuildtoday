// Pure helpers: safe to use in server AND client components.
//
// Chapter links have 2 modes:
//  - "path"      -> https://site.com/c/bihar   (works on vercel.app, no domain needed)
//  - "subdomain" -> https://bihar.site.com     (needs own domain + wildcard DNS)
//
// Jab domain + wildcard DNS ready ho jaye, Vercel me
// NEXT_PUBLIC_CHAPTER_LINKS=subdomain daal ke redeploy karna.

// Sirf ye chapters public site pe dikhenge (baaki chhupe rahenge)
export const PUBLIC_CHAPTER_SLUGS: string[] = ["bihar"];

export const chapterMode: "path" | "subdomain" =
  process.env.NEXT_PUBLIC_CHAPTER_LINKS === "subdomain" ? "subdomain" : "path";

// Link to a page INSIDE a chapter site.
// inChapter("bihar", "/")                -> /c/bihar        (path mode)
// inChapter("bihar", "/apply/volunteer") -> /c/bihar/apply/volunteer
export function inChapter(slug: string, path = "/"): string {
  const clean = path.startsWith("/") ? path : `/${path}`;
  if (chapterMode === "subdomain") return clean;
  return clean === "/" ? `/c/${slug}` : `/c/${slug}${clean}`;
}
