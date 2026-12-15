import { z } from "zod";
import { GUARDIAN_AGE } from "@/lib/validators";
import { eventPhase } from "@/lib/events";

// No server-only code here: the browser form and the API use the SAME rules.

const PHONE_OK = (v: string) => /^\+?\d{10,13}$/.test(v.replace(/[\s-]/g, ""));

export const REG_STATUSES = ["registered", "attended", "cancelled"] as const;
export const REG_STATUS_LABEL: Record<string, string> = {
  registered: "Registered",
  attended: "Attended",
  cancelled: "Cancelled",
};

export const eventRegSchema = z
  .object({
    full_name: z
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
      .min(1, "Enter your phone number")
      .refine(PHONE_OK, "Enter a valid phone number"),
    age: z
      .string()
      .trim()
      .refine(
        (v) => /^\d{1,3}$/.test(v) && Number(v) >= 5 && Number(v) <= 100,
        "Enter a valid age"
      ),
    city: z.string().trim().max(80, "Please keep this under 80 characters"),
    organisation: z
      .string()
      .trim()
      .max(150, "Please keep this under 150 characters"),
    notes: z.string().trim().max(500, "Please keep this under 500 characters"),
    guardian_name: z.string().trim().max(120),
    guardian_phone: z.string().trim().max(20),
    guardian_consent: z.boolean(),
    consent: z.boolean().refine((v) => v === true, "Please accept to continue"),
  })
  .superRefine((v, ctx) => {
    if (Number(v.age) >= GUARDIAN_AGE) return;
    if (!v.guardian_name) {
      ctx.addIssue({
        code: "custom",
        message: "Parent or guardian name is required",
        path: ["guardian_name"],
      });
    }
    if (!PHONE_OK(v.guardian_phone)) {
      ctx.addIssue({
        code: "custom",
        message: "Enter a valid parent or guardian phone number",
        path: ["guardian_phone"],
      });
    }
    if (!v.guardian_consent) {
      ctx.addIssue({
        code: "custom",
        message: "Parent or guardian consent is required",
        path: ["guardian_consent"],
      });
    }
  });

export type EventRegInput = z.infer<typeof eventRegSchema>;

export function needsGuardian(age: string): boolean {
  return /^\d{1,3}$/.test(age.trim()) && Number(age) < GUARDIAN_AGE;
}

export type RegEvent = {
  registrationEnabled: boolean;
  registrationOpen: boolean;
  deadline: string | null;
  capacity: number | null;
  startsAt: string;
  endsAt: string | null;
  kind: string;
};

// Can people register right now? `enabled: false` means the event takes no registrations.
export function registrationState(
  e: RegEvent,
  registered: number,
  now: Date = new Date()
): { enabled: boolean; open: boolean; reason: string } {
  if (!e.registrationEnabled) return { enabled: false, open: false, reason: "" };
  if (eventPhase(e.startsAt, e.endsAt, e.kind, now) === "past") {
    return { enabled: true, open: false, reason: "This event has ended." };
  }
  if (!e.registrationOpen) {
    return { enabled: true, open: false, reason: "Registration is closed." };
  }
  if (e.deadline && now.getTime() > new Date(e.deadline).getTime()) {
    return { enabled: true, open: false, reason: "The registration deadline has passed." };
  }
  if (e.capacity !== null && registered >= e.capacity) {
    return { enabled: true, open: false, reason: "This event is full." };
  }
  return { enabled: true, open: true, reason: "" };
}