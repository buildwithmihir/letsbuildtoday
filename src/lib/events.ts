// No server-only code here: used by the admin panel and the public pages.

export const EVENT_KINDS = [
  { value: "event", label: "Event" },
  { value: "workshop", label: "Workshop" },
  { value: "campaign", label: "Campaign" },
  { value: "initiative", label: "Initiative" },
  { value: "community", label: "Community activity" },
] as const;

export const KIND_LABEL: Record<string, string> = Object.fromEntries(
  EVENT_KINDS.map((k) => [k.value, k.label])
);

export const STATUS_LABEL: Record<string, string> = {
  draft: "Draft",
  published: "Published",
  archived: "Archived",
};

export type EventPhase = "upcoming" | "ongoing" | "past";

export const PHASE_LABEL: Record<EventPhase, string> = {
  upcoming: "Upcoming",
  ongoing: "Ongoing",
  past: "Past",
};

const IST_MIN = 330; // India is UTC+5:30, all year

// "2026-12-25T10:30" typed in the admin form (India time) -> ISO time, or null
export function fromIstLocal(value: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const ms = Date.parse(`${value}:00Z`) - IST_MIN * 60000;
  return Number.isNaN(ms) ? null : new Date(ms).toISOString();
}

// ISO time -> "2026-12-25T10:30" in India time, for the admin form
export function toIstLocal(iso: string | null | undefined): string {
  if (!iso) return "";
  const shifted = new Date(new Date(iso).getTime() + IST_MIN * 60000);
  return shifted.toISOString().slice(0, 16);
}

export function fmtDateTime(iso: string | null | undefined): string {
  if (!iso) return "";
  return new Date(iso).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function fmtDate(iso: string | null | undefined): string {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

// the last moment of the India calendar day that contains this time
function endOfIstDay(ms: number): number {
  const shifted = ms + IST_MIN * 60000;
  const dayStart = Math.floor(shifted / 86400000) * 86400000;
  return dayStart + 86400000 - 1 - IST_MIN * 60000;
}

// Upcoming, ongoing or past: worked out from the dates, nobody has to move an event.
export function eventPhase(
  startsAt: string,
  endsAt: string | null,
  kind: string,
  now: Date = new Date()
): EventPhase {
  const start = new Date(startsAt).getTime();
  const t = now.getTime();
  if (t < start) return "upcoming";

  let end: number | null = endsAt ? new Date(endsAt).getTime() : null;
  if (end === null) {
    // a one-day event or workshop ends with its day; campaigns and
    // initiatives without an end date keep going until archived
    if (kind === "event" || kind === "workshop") end = endOfIstDay(start);
    else return "ongoing";
  }
  return t <= end ? "ongoing" : "past";
}