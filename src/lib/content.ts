import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

// Fallback text, used only if the database has nothing for a key yet.
// Once the admin edits a key, the database value wins.
// Lists use one item per line. "pairs" use one "Title: description" per line.
export const CONTENT_DEFAULTS = {
  about_eyebrow: "About Us",
  about_heading: "A Movement by the Youth, for the Nation",
  about_body:
    "Let’s Build Today is a youth-led initiative that brings students, creators, institutions and communities together to turn ideas into real-world action.",
  about_body_2:
    "We bring people together to identify real-world problems, develop practical solutions and contribute towards the long-term development of communities, states and the nation.",
  vision:
    "A developed, inclusive and progressive society where communities actively participate in identifying and solving their problems.",
  mission:
    "To connect young people, communities, institutions and decision-makers to identify challenges, develop practical solutions and encourage meaningful action.",

  // ---- About page ----
  about_page_intro:
    "Let’s Build Today is a youth-led development and problem-solving initiative. We identify real-world problems, connect people, develop practical solutions and contribute towards the long-term development of communities, states and the nation.",
  why_we_exist:
    "Communities across the country live with everyday problems in education, healthcare, infrastructure, jobs, agriculture, the environment and public services. The people who face these problems rarely have a clear way to raise them, and the young people who want to help rarely have a clear way to act. Let’s Build Today exists to bring the two together.",
  objectives: [
    "Identify real-world problems faced by communities.",
    "Connect young people, communities, institutions and decision-makers.",
    "Develop practical solutions together with the people affected.",
    "Encourage meaningful action and follow the progress openly.",
    "Grow a network of chapters across states, districts and cities.",
  ].join("\n"),
  approach_steps: [
    "Identify Problems: Listen to communities and record the challenges they face.",
    "Connect People: Bring students, creators, institutions and decision-makers together.",
    "Develop Solutions: Turn ideas into practical, workable proposals.",
    "Present Ideas: Put the best ideas in front of the people who can act on them.",
    "Follow Progress: Track what happens next and share it openly.",
  ].join("\n"),
  values: [
    "Youth participation: Young people are partners in development, not an audience.",
    "Collaboration: Real change needs students, communities and institutions working together.",
    "Practical impact: We care about solutions that can actually be used.",
    "Transparency: We publish only verified numbers and confirmed partners.",
    "Inclusion: Every community and every voice deserves to be heard.",
  ].join("\n"),
  what_we_do: [
    "Student ideas competitions: Students spot problems around them and propose practical fixes.",
    "Workshops and campaigns: Skill-building sessions and community campaigns led by our chapters.",
    "Community initiatives: Local activities that put good ideas to work.",
    "Chapters across India: State, district and city chapters run programmes close to the people they serve.",
  ].join("\n"),
  philosophy:
    "We believe development works best when it starts with the people who live with the problem. Solutions should be practical, tested against real conditions and shared openly, so that others can learn from them and build on them.",
  long_term_goals: [
    "Contribute to the long-term development of communities, states and the nation.",
    "Grow from one state to chapters across the whole country.",
    "Make real problems, ideas and progress visible to the public.",
    "Help a new generation of young people see themselves as nation-builders.",
  ].join("\n"),

  // ---- Legal pages ----
  contact_email: "",
  contact_phone: "",
  contact_address: "",
  social_facebook: "",
  social_instagram: "",
  social_x: "",
  social_linkedin: "",
  social_youtube: "",
} as const;

export type ContentKey = keyof typeof CONTENT_DEFAULTS;
export type SiteContent = Record<ContentKey, string>;

export function parseLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function parsePairs(text: string): { title: string; body: string }[] {
  return parseLines(text).map((line) => {
    const i = line.indexOf(": ");
    return i === -1
      ? { title: line, body: "" }
      : { title: line.slice(0, i).trim(), body: line.slice(i + 2).trim() };
  });
}

// Cached per request, so many components can call it with one DB hit.
export const getSiteContent = cache(async (): Promise<SiteContent> => {
  const content: SiteContent = { ...CONTENT_DEFAULTS };

  try {
    const supabase = await createClient();
    const { data } = await supabase.from("site_content").select("key, value");

    for (const row of data ?? []) {
      if (row.key in content && typeof row.value === "string") {
        content[row.key as ContentKey] = row.value;
      }
    }
  } catch {
    // If the database is unreachable the site still renders with defaults.
  }

  return content;
});