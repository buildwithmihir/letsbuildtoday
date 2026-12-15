// No server-only code here: used by the admin panel and the public pages.

export const REPORT_KINDS = [
  { value: "annual", label: "Annual report" },
  { value: "activity", label: "Activity report" },
  { value: "progress", label: "Project progress report" },
  { value: "achievement", label: "Achievement" },
] as const;

export const KIND_LABEL: Record<string, string> = Object.fromEntries(
  REPORT_KINDS.map((k) => [k.value, k.label])
);

// Only hints for the admin: the real number is always typed in by hand.
export const REF_KEYS = [
  { value: "problems_reported", label: "Problems reported" },
  { value: "problems_verified", label: "Problems verified" },
  { value: "problems_resolved", label: "Problems resolved or closed" },
  { value: "ideas_submitted", label: "Ideas submitted" },
  { value: "chapters_active", label: "Active chapters (state, district, city)" },
  { value: "volunteers_approved", label: "Volunteers approved" },
  { value: "students_approved", label: "Students approved" },
  { value: "events_published", label: "Events and initiatives published" },
] as const;

export const ANNOUNCEMENT_CATEGORIES = [
  { value: "announcement", label: "Official announcements" },
  { value: "notice", label: "Important notices" },
  { value: "organisation", label: "Organisational updates" },
  { value: "chapter", label: "Chapter announcements" },
  { value: "opportunity", label: "Opportunities" },
  { value: "event", label: "Event announcements" },
] as const;

export const CATEGORY_LABEL: Record<string, string> = Object.fromEntries(
  ANNOUNCEMENT_CATEGORIES.map((c) => [c.value, c.label])
);