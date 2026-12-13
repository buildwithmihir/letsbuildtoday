import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getSiteContent } from "@/lib/content";

type Doc = {
  title: string;
  intro: string;
  sections: { title: string; body: string[] }[];
};

const UPDATED = "December 2026";

function documents(contactEmail: string): Record<string, Doc> {
  const contact = contactEmail
    ? `You can write to us at ${contactEmail}.`
    : "You can reach us through the contact details published on this website.";

  return {
    privacy: {
      title: "Privacy Policy",
      intro:
        "This policy explains what personal information Let’s Build Today collects through this website, why we collect it and the choices you have.",
      sections: [
        {
          title: "Who we are",
          body: [
            "Let’s Build Today is a youth-led development and problem-solving initiative. When this policy says “we”, it means Let’s Build Today and its chapters.",
          ],
        },
        {
          title: "What we collect",
          body: [
            "When you apply or register, we collect what you type into the form: your name, email address, phone number, age, school, college or course, state, district and city, your interests and skills, your answers to the questions asked, and a referral code if you enter one.",
            "If you are under 18, we also collect the name and phone number of a parent or guardian, their email address if you choose to give it, and their consent.",
            "We keep a record of the emails we send you about your application, and the basic technical information needed to run the website securely.",
          ],
        },
        {
          title: "Why we collect it",
          body: [
            "We use your information to process your application, to contact you about it (including a confirmation email and an email when its status changes), to run programmes and events, to prevent duplicate or spam submissions, and to understand how many people each chapter and each referral code has reached.",
          ],
        },
        {
          title: "Who can see it",
          body: [
            "Your application is visible only to the authorised Let’s Build Today administrators who manage the chapter you applied to, and to our top-level administrators. We do not publish your personal information on this website, and we do not sell it.",
            "Companies that help us run the website, such as our hosting, database and email delivery providers, handle information on our behalf only to provide those services.",
          ],
        },
        {
          title: "Children and young people",
          body: [
            "Many of our participants are students under 18. If you are under 18, we ask for a parent or guardian’s details and consent. We use these only to confirm the registration and, where needed, to contact your family about it.",
          ],
        },
        {
          title: "How long we keep it",
          body: [
            "We keep application information for as long as it is needed for the programme and our related records, and then delete or anonymise it. You can ask us to delete your information sooner.",
          ],
        },
        {
          title: "Your choices",
          body: [
            "You can ask to see the information we hold about you, to correct it, to delete it, or to withdraw your consent. " +
              contact,
          ],
        },
        {
          title: "Security",
          body: [
            "We take reasonable steps to protect your information, including role-based access for administrators, secure logins and encrypted connections. No system is completely secure, so we cannot promise absolute security.",
          ],
        },
        {
          title: "Changes to this policy",
          body: [
            "We may update this policy from time to time. The date at the top of this page shows when it was last changed.",
          ],
        },
        { title: "Contact", body: [contact] },
      ],
    },
    terms: {
      title: "Terms & Conditions",
      intro:
        "By using this website or applying through it, you agree to these terms. Please read them with our Privacy Policy.",
      sections: [
        {
          title: "Using the website",
          body: [
            "Please use the website lawfully and respectfully. Do not submit false information, send spam, try to get into the admin area, or interfere with how the website works.",
          ],
        },
        {
          title: "Applications and registrations",
          body: [
            "The information you give must be true and must be yours. If you are under 18, a parent or guardian must know about and agree to your registration.",
            "Applying does not guarantee selection. Our administrators decide whether to approve, shortlist or reject an application, and we may open or close registrations at any time.",
          ],
        },
        {
          title: "What you submit",
          body: [
            "You keep ownership of the ideas and content you submit. You allow us to use them to run Let’s Build Today and its programmes.",
            "We will not publish photographs or stories that identify you without your permission.",
          ],
        },
        {
          title: "Our name and content",
          body: [
            "The Let’s Build Today name, logos, text and design belong to Let’s Build Today. Please do not use them without our permission.",
          ],
        },
        {
          title: "Other websites",
          body: [
            "This website may link to other websites. We are not responsible for their content or practices.",
          ],
        },
        {
          title: "Availability and responsibility",
          body: [
            "We try to keep the website available and accurate, but it is provided as it is. To the extent the law allows, we are not responsible for losses that result from using it or from it being unavailable.",
          ],
        },
        {
          title: "Changes to these terms",
          body: [
            "We may update these terms from time to time. Using the website after a change means you accept the updated terms.",
          ],
        },
        {
          title: "Governing law",
          body: ["These terms are governed by the laws of India."],
        },
        { title: "Contact", body: [contact] },
      ],
    },
  };
}

type PageProps = { params: Promise<{ doc: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { doc } = await params;
  const titles: Record<string, string> = {
    privacy: "Privacy Policy",
    terms: "Terms & Conditions",
  };
  return titles[doc] ? { title: titles[doc] } : {};
}

export default async function LegalPage({ params }: PageProps) {
  const { doc } = await params;
  const content = await getSiteContent();
  const all = documents(content.contact_email);
  const page = all[doc];
  if (!page) notFound();

  const other = doc === "privacy" ? "terms" : "privacy";

  return (
    <section className="px-5 pb-8 pt-36 sm:px-8 lg:px-12 lg:pt-44">
      <article className="mx-auto max-w-3xl">
        <p className="eyebrow text-brand">Legal</p>
        <h1 className="mt-4 font-heading text-[clamp(2.6rem,6vw,4.6rem)] font-extrabold leading-[0.98] tracking-[-0.04em]">
          {page.title}
        </h1>
        <p className="mt-3 text-sm font-semibold text-muted">
          Last updated: {UPDATED}
        </p>
        <p className="mt-8 text-lg leading-relaxed text-muted">{page.intro}</p>

        <div className="mt-12 space-y-10">
          {page.sections.map((s, i) => (
            <section key={s.title}>
              <h2 className="font-heading text-2xl font-extrabold">
                <span className="mr-3 text-brand">{i + 1}.</span>
                {s.title}
              </h2>
              {s.body.map((p) => (
                <p key={p} className="mt-3 leading-relaxed text-foreground/85">
                  {p}
                </p>
              ))}
            </section>
          ))}
        </div>

        <p className="mt-14 border-t border-line pt-6 text-sm">
          Also read our{" "}
          <Link
            href={`/legal/${other}`}
            className="font-bold text-brand underline-offset-4 hover:underline"
          >
            {other === "privacy" ? "Privacy Policy" : "Terms & Conditions"}
          </Link>
          .
        </p>
      </article>
    </section>
  );
}