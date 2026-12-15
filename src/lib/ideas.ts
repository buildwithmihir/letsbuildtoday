import { z } from "zod";
import { INDIAN_STATES } from "@/lib/validators";

// No server-only code here: the browser form and the API use the SAME rules.

export const IDEA_LIMITS = {
  maxDocs: 2,
  docBytes: 1_000_000,
  totalBytes: 2_200_000,
} as const;

export const IDEA_STAGE_LABEL: Record<string, string> = {
  under_consideration: "Under consideration",
  being_implemented: "Being implemented",
  implemented: "Implemented",
};

export const ideaSchema = z.object({
  title: z
    .string()
    .trim()
    .min(5, "Give the idea a short title (at least 5 characters)")
    .max(150, "Please keep the title under 150 characters"),
  category: z.string().trim().min(1, "Choose a category").max(60),
  problem_code: z
    .string()
    .trim()
    .max(20)
    .refine(
      (v) => v === "" || /^PRB-[A-Za-z0-9]{8}$/.test(v),
      "A Problem ID looks like PRB-1A2B3C4D"
    ),
  state: z
    .string()
    .refine(
      (v) => v === "" || (INDIAN_STATES as readonly string[]).includes(v),
      "Choose a valid state"
    ),
  explanation: z
    .string()
    .trim()
    .min(30, "Please explain the idea in at least 30 characters")
    .max(3000, "Please keep this under 3000 characters"),
  proposed_solution: z
    .string()
    .trim()
    .min(30, "Please describe the solution in at least 30 characters")
    .max(3000, "Please keep this under 3000 characters"),
  expected_impact: z
    .string()
    .trim()
    .min(10, "Tell us what change this could bring")
    .max(1500, "Please keep this under 1500 characters"),
  resources: z.string().trim().max(1000, "Please keep this under 1000 characters"),
  submitter_name: z
    .string()
    .trim()
    .min(2, "Enter your name")
    .max(120, "Please keep this under 120 characters"),
  submitter_email: z
    .string()
    .trim()
    .min(1, "Enter your email address")
    .max(254)
    .email("Enter a valid email address"),
  show_name: z.boolean(),
  consent: z.boolean().refine((v) => v === true, "Please accept to continue"),
});

export type IdeaInput = z.infer<typeof ideaSchema>;