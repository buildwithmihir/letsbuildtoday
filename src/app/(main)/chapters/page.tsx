import type { Metadata } from "next";
import ChaptersSection from "@/components/home/ChaptersSection";
import { chapterUrl, getActiveChapters } from "@/lib/chapter";

export const metadata: Metadata = {
  title: "Chapters",
  description:
    "Find the Let’s Build Today chapter closest to you, from the national chapter to state, district and city chapters.",
};

export default async function ChaptersPage() {
  const chapters = await getActiveChapters();
  const items = chapters.map((c) => ({ ...c, href: chapterUrl(c) }));

  return (
    <ChaptersSection
      chapters={items}
      heading="Our Chapters"
      intro="Let’s Build Today works through chapters at the national, state, district and city level. Find the one closest to you."
      pageMode
    />
  );
}