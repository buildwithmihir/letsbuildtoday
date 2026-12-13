import { z } from "zod";

// This file has no server-only code, so the browser form and the API
// both use the SAME rules.

export const FORM_KEYS = ["student", "volunteer", "ambassador"] as const;
export type FormKey = (typeof FORM_KEYS)[number];

// Below this age a parent/guardian consent is required
export const GUARDIAN_AGE = 18;

export const INDIAN_STATES = [
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chhattisgarh",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
  "Andaman and Nicobar Islands",
  "Chandigarh",
  "Dadra and Nagar Haveli and Daman and Diu",
  "Delhi",
  "Jammu and Kashmir",
  "Ladakh",
  "Lakshadweep",
  "Puducherry",
] as const;

export const AREAS_OF_INTEREST = [
  "Education",
  "Healthcare",
  "Infrastructure",
  "Employment & Skill Development",
  "Agriculture & Rural Development",
  "Environment & Sustainability",
  "Governance & Public Services",
  "Technology & Innovation",
  "Women & Child Development",
  "Social Development",
] as const;

export type FieldType =
  | "text"
  | "email"
  | "tel"
  | "number"
  | "url"
  | "select"
  | "textarea"
  | "chips";

export type FieldDef = {
  name: string;
  label: string;
  type: FieldType;
  required?: boolean;
  options?: readonly string[];
  placeholder?: string;
  max?: number;
  help?: string;
  wide?: boolean;
  autoComplete?: string;
};

const FULL_NAME: FieldDef = {
  name: "full_name",
  label: "Full name",
  type: "text",
  required: true,
  max: 120,
  autoComplete: "name",
};
const EMAIL: FieldDef = {
  name: "email",
  label: "Email address",
  type: "email",
  required: true,
  autoComplete: "email",
};
const PHONE: FieldDef = {
  name: "phone",
  label: "Phone number",
  type: "tel",
  required: true,
  placeholder: "10-digit mobile number",
  autoComplete: "tel",
};
const AGE: FieldDef = {
  name: "age",
  label: "Age",
  type: "number",
  required: true,
};
const STATE: FieldDef = {
  name: "state",
  label: "State",
  type: "select",
  required: true,
  options: INDIAN_STATES,
  autoComplete: "address-level1",
};
const DISTRICT: FieldDef = {
  name: "district",
  label: "District",
  type: "text",
  required: true,
  max: 80,
};
const CITY: FieldDef = {
  name: "city",
  label: "City / town / village",
  type: "text",
  required: true,
  max: 80,
  autoComplete: "address-level2",
};
const AREAS: FieldDef = {
  name: "areas_of_interest",
  label: "Areas of interest",
  type: "chips",
  required: true,
  options: AREAS_OF_INTEREST,
  wide: true,
};

export const FORM_FIELDS: Record<FormKey, FieldDef[]> = {
  student: [
    FULL_NAME,
    EMAIL,
    PHONE,
    AGE,
    {
      name: "school_college",
      label: "School / college name",
      type: "text",
      required: true,
      max: 160,
    },
    {
      name: "class_course",
      label: "Current class or course",
      type: "text",
      required: true,
      max: 80,
      placeholder: "e.g. Class 9, B.A. 2nd year",
    },
    STATE,
    DISTRICT,
    CITY,
    AREAS,
    {
      name: "skills",
      label: "Skills",
      type: "textarea",
      required: true,
      max: 400,
      placeholder: "e.g. public speaking, drawing, coding, writing",
      wide: true,
    },
    {
      name: "referral_code",
      label: "CA referred by (optional)",
      type: "text",
      max: 20,
      placeholder: "Referral code",
      help: "If a Campus Ambassador told you about us, enter their referral code.",
    },
  ],
  volunteer: [
    FULL_NAME,
    EMAIL,
    PHONE,
    AGE,
    STATE,
    DISTRICT,
    CITY,
    {
      name: "background",
      label: "Educational or professional background",
      type: "text",
      required: true,
      max: 200,
      wide: true,
    },
    {
      name: "skills",
      label: "Skills and interests",
      type: "textarea",
      required: true,
      max: 500,
      wide: true,
    },
    AREAS,
    {
      name: "motivation",
      label: "Why do you want to volunteer?",
      type: "textarea",
      required: true,
      max: 1000,
      wide: true,
    },
    {
      name: "experience",
      label: "Previous experience (optional)",
      type: "textarea",
      max: 1000,
      wide: true,
    },
    {
      name: "availability",
      label: "Availability",
      type: "select",
      required: true,
      options: ["Weekdays", "Weekends", "Both weekdays and weekends", "Flexible"],
    },
  ],
  ambassador: [
    FULL_NAME,
    EMAIL,
    PHONE,
    {
      name: "college",
      label: "College or university name",
      type: "text",
      required: true,
      max: 160,
      wide: true,
    },
    {
      name: "course",
      label: "Course",
      type: "text",
      required: true,
      max: 100,
    },
    {
      name: "year_of_study",
      label: "Year of study",
      type: "select",
      required: true,
      options: ["1st year", "2nd year", "3rd year", "4th year", "5th year or above"],
    },
    STATE,
    CITY,
    {
      name: "institution_type",
      label: "Institution type",
      type: "select",
      required: true,
      options: ["School", "College", "University", "Other"],
    },
    {
      name: "leadership_experience",
      label: "Previous leadership or extracurricular experience",
      type: "textarea",
      required: true,
      max: 1000,
      wide: true,
    },
    {
      name: "motivation",
      label: "Why do you want to become a Campus Ambassador?",
      type: "textarea",
      required: true,
      max: 1000,
      wide: true,
    },
    {
      name: "social_profile",
      label: "Social media profile (optional)",
      type: "url",
      max: 200,
      placeholder: "https://",
      wide: true,
    },
  ],
};

export const FORM_META: Record<
  FormKey,
  { title: string; intro: string; hasAge: boolean }
> = {
  student: {
    title: "Student Registration",
    intro: "Join the platform, take part in activities and contribute your ideas.",
    hasAge: true,
  },
  volunteer: {
    title: "Become a Volunteer",
    intro: "Contribute your time and skills to meaningful initiatives.",
    hasAge: true,
  },
  ambassador: {
    title: "Become a Campus Ambassador",
    intro: "Represent Let’s Build Today at your educational institution.",
    hasAge: false,
  },
};

export function needsGuardian(form: FormKey, age: unknown): boolean {
  if (!FORM_META[form].hasAge) return false;
  const text = String(age ?? "").trim();
  return /^\d+$/.test(text) && Number(text) < GUARDIAN_AGE;
}

const PHONE_OK = (v: string) => /^\+?\d{10,13}$/.test(v.replace(/[\s-]/g, ""));

function fieldSchema(f: FieldDef): z.ZodTypeAny {
  const max = f.max ?? 200;
  const required = "This field is required";
  const tooLong = `Please keep this under ${max} characters`;

  switch (f.type) {
    case "email":
      return z
        .string()
        .trim()
        .min(1, required)
        .max(254, tooLong)
        .email("Enter a valid email address");
    case "tel":
      return z
        .string()
        .trim()
        .min(1, required)
        .refine(PHONE_OK, "Enter a valid phone number");
    case "number":
      return z
        .string()
        .trim()
        .min(1, required)
        .refine(
          (v) => /^\d{1,3}$/.test(v) && Number(v) >= 10 && Number(v) <= 100,
          "Enter a valid age (10 to 100)"
        );
    case "select":
      return z
        .string()
        .min(1, "Please choose one")
        .refine((v) => (f.options ?? []).includes(v), "Please choose a valid option");
    case "chips":
      return z
        .array(z.string())
        .min(1, "Choose at least one")
        .refine(
          (arr) => arr.every((v) => (f.options ?? []).includes(v)),
          "Invalid selection"
        );
    case "url":
      return z
        .string()
        .trim()
        .max(max, tooLong)
        .refine(
          (v) => v === "" || /^https?:\/\/\S+\.\S+$/i.test(v),
          "Enter a full link starting with https://"
        )
        .optional();
    default:
      return f.required
        ? z.string().trim().min(1, required).max(max, tooLong)
        : z.string().trim().max(max, tooLong).optional();
  }
}

export function buildSchema(form: FormKey) {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const f of FORM_FIELDS[form]) shape[f.name] = fieldSchema(f);

  shape.guardian_name = z.string().trim().max(120).optional();
  shape.guardian_phone = z.string().trim().max(20).optional();
  shape.guardian_email = z.string().trim().max(254).optional();
  shape.guardian_consent = z.boolean().optional();
  shape.consent = z
    .boolean()
    .refine((v) => v === true, "Please accept to continue");

  return z.object(shape).superRefine((value, ctx) => {
    const v = value as Record<string, unknown>;
    if (!needsGuardian(form, v.age)) return;

    if (!String(v.guardian_name ?? "").trim()) {
      ctx.addIssue({
        code: "custom",
        message: "Parent or guardian name is required",
        path: ["guardian_name"],
      });
    }
    if (!PHONE_OK(String(v.guardian_phone ?? ""))) {
      ctx.addIssue({
        code: "custom",
        message: "Enter a valid parent or guardian phone number",
        path: ["guardian_phone"],
      });
    }
    const gEmail = String(v.guardian_email ?? "").trim();
    if (gEmail && !/^\S+@\S+\.\S+$/.test(gEmail)) {
      ctx.addIssue({
        code: "custom",
        message: "Enter a valid email address",
        path: ["guardian_email"],
      });
    }
    if (v.guardian_consent !== true) {
      ctx.addIssue({
        code: "custom",
        message: "Parent or guardian consent is required",
        path: ["guardian_consent"],
      });
    }
  });
}