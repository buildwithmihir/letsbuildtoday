import { z } from "zod";
import { INDIAN_STATES } from "@/lib/validators";

// This file has no server-only code, so the browser form and the API
// both use the SAME rules.

export const PROBLEM_LIMITS = {
  maxPhotos: 3,
  photoBytes: 700_000, // the browser compresses each photo below this
  documentBytes: 1_000_000, // one PDF
  totalBytes: 3_800_000, // all files together (the host limits a request to about 4.5 MB)
} as const;

const PHONE_OK = (v: string) => /^\+?\d{10,13}$/.test(v.replace(/[\s-]/g, ""));

export const problemSchema = z.object({
  title: z
    .string()
    .trim()
    .min(5, "Give the problem a short title (at least 5 characters)")
    .max(150, "Please keep the title under 150 characters"),
  category: z.string().trim().min(1, "Choose a category").max(60),
  description: z
    .string()
    .trim()
    .min(30, "Please describe the problem in at least 30 characters")
    .max(3000, "Please keep the description under 3000 characters"),
  state: z
    .string()
    .refine((v) => (INDIAN_STATES as readonly string[]).includes(v), "Choose a state"),
  district: z
    .string()
    .trim()
    .min(2, "Enter the district")
    .max(80, "Please keep this under 80 characters"),
  locality: z
    .string()
    .trim()
    .min(2, "Enter the city, village or locality")
    .max(100, "Please keep this under 100 characters"),
  landmark: z.string().trim().max(200, "Please keep this under 200 characters"),
  reporter_name: z
    .string()
    .trim()
    .min(2, "Enter your name")
    .max(120, "Please keep this under 120 characters"),
  reporter_email: z
    .string()
    .trim()
    .min(1, "Enter your email address")
    .max(254)
    .email("Enter a valid email address"),
  reporter_phone: z
    .string()
    .trim()
    .max(20)
    .refine((v) => v === "" || PHONE_OK(v), "Enter a valid phone number"),
  consent: z.boolean().refine((v) => v === true, "Please accept to continue"),
});

export type ProblemInput = z.infer<typeof problemSchema>;

export const PROBLEM_STATUS_LABEL: Record<string, string> = {
  reported: "Reported",
  assigned: "Assigned",
  in_progress: "In progress",
  resolved: "Resolved",
  closed: "Closed",
};