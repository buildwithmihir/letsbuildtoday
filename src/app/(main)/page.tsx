import Hero from "@/components/home/Hero";
import AboutSection from "@/components/home/AboutSection";
import VisionMission from "@/components/home/VisionMission";
import ImpactStrip from "@/components/home/ImpactStrip";
import HomeHighlights, { TakePartBanner } from "@/components/home/HomeHighlights";
import GalleryStrip from "@/components/home/GalleryStrip";
import PartnersStrip from "@/components/home/PartnersStrip";
import ChaptersSection from "@/components/home/ChaptersSection";
import RibbonLoader from "@/components/home/RibbonLoader";
import { getSiteContent } from "@/lib/content";
import { chapterUrl, getActiveChapters } from "@/lib/chapter";
import { getHomeData } from "@/lib/public-home";

// always fresh: new problems, events and updates show up straight away
export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [content, chapters, home] = await Promise.all([
    getSiteContent(),
    getActiveChapters(),
    getHomeData(),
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
      <ImpactStrip stats={home.stats} />
      <HomeHighlights data={home} />
      <GalleryStrip />
      <PartnersStrip />
      <ChaptersSection
        chapters={chapterCards}
        heading="Our Chapters"
        intro="From the national chapter to city chapters, find where you can take part."
        showViewAll
      />
      <TakePartBanner />
      <RibbonLoader />
    </>
  );
}