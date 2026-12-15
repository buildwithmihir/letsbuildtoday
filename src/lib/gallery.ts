// No server-only code here: used by the admin panel and the public pages.

export const GALLERY_CATEGORIES = [
  { value: "event", label: "Events" },
  { value: "field_activity", label: "Field activities" },
  { value: "community", label: "Community interactions" },
  { value: "story", label: "Stories" },
  { value: "interview", label: "Interviews" },
  { value: "success_story", label: "Success stories" },
] as const;

export const CATEGORY_LABEL: Record<string, string> = Object.fromEntries(
  GALLERY_CATEGORIES.map((c) => [c.value, c.label])
);

// The chips on the public page: "Photographs" and "Videos" depend on what an
// entry contains, the others on its category.
export const TYPE_TABS: { key: string; label: string }[] = [
  { key: "", label: "All" },
  { key: "photographs", label: "Photographs" },
  { key: "videos", label: "Videos" },
  ...GALLERY_CATEGORIES.map((c) => ({ key: c.value, label: c.label })),
];

export type VideoInfo = {
  provider: "youtube" | "vimeo";
  id: string;
  embedUrl: string;
  watchUrl: string;
  thumb: string | null;
};

const YT_ID = /^[A-Za-z0-9_-]{11}$/;

// Accepts only https links to YouTube or Vimeo. Anything else returns null.
export function parseVideo(input: string): VideoInfo | null {
  let u: URL;
  try {
    u = new URL(input.trim());
  } catch {
    return null;
  }
  if (u.protocol !== "https:") return null;

  const host = u.hostname.toLowerCase().replace(/^(www|m)\./, "");

  if (host === "youtu.be" || host === "youtube.com") {
    let id: string | null = null;
    if (host === "youtu.be") {
      id = u.pathname.slice(1).split("/")[0];
    } else if (u.pathname === "/watch") {
      id = u.searchParams.get("v");
    } else {
      id = u.pathname.match(/^\/(?:embed|shorts|live)\/([A-Za-z0-9_-]{11})/)?.[1] ?? null;
    }
    if (!id || !YT_ID.test(id)) return null;
    return {
      provider: "youtube",
      id,
      embedUrl: `https://www.youtube-nocookie.com/embed/${id}`,
      watchUrl: `https://www.youtube.com/watch?v=${id}`,
      thumb: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
    };
  }

  if (host === "vimeo.com") {
    const id = u.pathname.match(/^\/(\d{6,12})/)?.[1];
    if (!id) return null;
    return {
      provider: "vimeo",
      id,
      embedUrl: `https://player.vimeo.com/video/${id}`,
      watchUrl: `https://vimeo.com/${id}`,
      thumb: null,
    };
  }

  return null;
}