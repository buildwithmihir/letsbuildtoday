import Hero from "@/components/home/Hero";
import AboutSection from "@/components/home/AboutSection";
import VisionMission from "@/components/home/VisionMission";
import ChaptersSection from "@/components/home/ChaptersSection";
import RibbonLoader from "@/components/home/RibbonLoader";
import { getSiteContent } from "@/lib/content";
import { chapterUrl, getActiveChapters } from "@/lib/chapter";

export default async function HomePage() {
  const [content, chapters] = await Promise.all([
    getSiteContent(),
    getActiveChapters(),
  ]);

  const chapterCards = chapters
    .slice(0, 6)
    .map((c) => ({ ...c, href: chapterUrl(c) }));

  return (
    <>
      <Hero />
      <AboutSection
        eyebrow={content.about_eyebrow}
        heading={content.about_heading}
        body={content.about_body}
        body2={content.about_body_2}
      />
      <VisionMission vision={content.vision} mission={content.mission} />
      <ChaptersSection
        chapters={chapterCards}
        heading="Our Chapters"
        intro="From the national chapter to city chapters, find where you can take part."
        showViewAll
      />
      <RibbonLoader />
    </>
  );
}