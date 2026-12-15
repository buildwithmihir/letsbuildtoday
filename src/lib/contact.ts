import { z } from "zod";

// No server-only code here: the browser forms and the API use the SAME rules.

export const ENQUIRY_KINDS = [
  { value: "general", label: "General enquiry" },
  { value: "partnership", label: "Partnership enquiry" },
  { value: "other", label: "Other" },
] as const;

export const ENQUIRY_KIND_LABEL: Record<string, string> = Object.fromEntries(
  ENQUIRY_KINDS.map((k) => [k.value, k.label])
);

export const ENQUIRY_STATUS_LABEL: Record<string, string> = {
  new: "New",
  in_progress: "In progress",
  resolved: "Resolved",
};

export const PARTNER_CATEGORIES = [
  { value: "institutional", label: "Institutional partners" },
  { value: "educational", label: "Educational partners" },
  { value: "organisational", label: "Organisational partners" },
  { value: "knowledge", label: "Knowledge partners" },
  { value: "supporting", label: "Supporting organisations" },
] as const;

export const PARTNER_CATEGORY_LABEL: Record<string, string> = Object.fromEntries(
  PARTNER_CATEGORIES.map((c) => [c.value, c.label])
);

const PHONE_OK = (v: string) => /^\+?\d{10,13}$/.test(v.replace(/[\s-]/g, ""));

export const enquirySchema = z
  .object({
    kind: z.enum(["general", "partnership", "other"]),
    name: z
      .string()
      .trim()
      .min(2, "Enter your name")
      .max(120, "Please keep this under 120 characters"),
    email: z
      .string()
      .trim()
      .min(1, "Enter your email address")
      .max(254)
      .email("Enter a valid email address"),
    phone: z
      .string()
      .trim()
      .max(20)
      .refine((v) => v === "" || PHONE_OK(v), "Enter a valid phone number"),
    organisation: z.string().trim().max(150, "Please keep this under 150 characters"),
    subject: z.string().trim().max(150, "Please keep this under 150 characters"),
    message: z
      .string()
      .trim()
      .min(10, "Please write at least 10 characters")
      .max(3000, "Please keep this under 3000 characters"),
    consent: z.boolean().refine((v) => v === true, "Please accept to continue"),
  })
  .superRefine((v, ctx) => {
    if (v.kind === "partnership" && v.organisation.length < 2) {
      ctx.addIssue({
        code: "custom",
        message: "Enter your organisation's name",
        path: ["organisation"],
      });
    }
  });

export type EnquiryInput = z.infer<typeof enquirySchema>;

export const newsletterSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Enter your email address")
    .max(254)
    .email("Enter a valid email address"),
  consent: z.boolean().refine((v) => v === true, "Please tick the box to subscribe"),
});

// ---- contact details shown on the website (typed in the admin panel) ----
// Every value is checked again here, so a wrong entry can never become a bad link.

export const SOCIALS = [
  { key: "social_facebook", label: "Facebook" },
  { key: "social_instagram", label: "Instagram" },
  { key: "social_x", label: "X" },
  { key: "social_linkedin", label: "LinkedIn" },
  { key: "social_youtube", label: "YouTube" },
] as const;

export const validEmail = (v: string) =>
  /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/.test(v.trim()) ? v.trim() : "";

export const validPhone = (v: string) =>
  /^[+\d\s()-]{7,20}$/.test(v.trim()) ? v.trim() : "";

export const validHttps = (v: string) =>
  /^https:\/\/[^\s"'<>]+$/.test(v.trim()) ? v.trim() : "";

export function contactDetails(c: Record<string, string>) {
  return {
    email: validEmail(c.contact_email ?? ""),
    phone: validPhone(c.contact_phone ?? ""),
    address: (c.contact_address ?? "").trim().slice(0, 300),
    socials: SOCIALS.map((s) => ({ label: s.label, href: validHttps(c[s.key] ?? "") })).filter(
      (s) => s.href
    ),
  };
}