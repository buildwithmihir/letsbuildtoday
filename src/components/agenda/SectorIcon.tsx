// Simple line icons for the sectors. Works in server and client components.

export const ICON_OPTIONS = [
  { value: "education", label: "Education (cap)" },
  { value: "health", label: "Healthcare (heart)" },
  { value: "infrastructure", label: "Infrastructure (road)" },
  { value: "jobs", label: "Jobs (briefcase)" },
  { value: "agriculture", label: "Agriculture (sprout)" },
  { value: "environment", label: "Environment (globe)" },
  { value: "governance", label: "Governance (building)" },
  { value: "technology", label: "Technology (chip)" },
  { value: "women", label: "Women & child (person)" },
  { value: "social", label: "Social (people)" },
  { value: "compass", label: "General (compass)" },
] as const;

const PATHS: Record<string, React.ReactNode> = {
  education: (
    <>
      <path d="M22 10 12 5 2 10l10 5 10-5Z" />
      <path d="M6 12v5c3 2 9 2 12 0v-5" />
    </>
  ),
  health: (
    <path d="M12 21s-7-4.6-9-9.2C1.6 8.4 3.5 5 6.8 5c2 0 3.5 1 5.2 3 1.7-2 3.2-3 5.2-3 3.3 0 5.2 3.4 3.8 6.8C19 16.4 12 21 12 21Z" />
  ),
  infrastructure: (
    <>
      <path d="M4 21 8 3" />
      <path d="M20 21 16 3" />
      <path d="M12 6v3M12 12v3M12 18v3" />
    </>
  ),
  jobs: (
    <>
      <rect x="3" y="7" width="18" height="13" rx="2" />
      <path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2" />
      <path d="M3 13h18" />
    </>
  ),
  agriculture: (
    <>
      <path d="M12 21V11" />
      <path d="M12 11C12 7 9 5 5 5c0 4 2 6 7 6Z" />
      <path d="M12 13c0-3 2.5-5 7-5 0 4-2.5 6-7 5Z" />
    </>
  ),
  environment: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18" />
      <path d="M12 3c3 3 3 15 0 18" />
      <path d="M12 3c-3 3-3 15 0 18" />
    </>
  ),
  governance: (
    <>
      <path d="M3 21h18" />
      <path d="M5 21V10M9 21V10M15 21V10M19 21V10" />
      <path d="M12 3 3 8h18l-9-5Z" />
    </>
  ),
  technology: (
    <>
      <rect x="6" y="6" width="12" height="12" rx="2" />
      <rect x="9.5" y="9.5" width="5" height="5" />
      <path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4" />
    </>
  ),
  women: (
    <>
      <circle cx="12" cy="6" r="3" />
      <path d="M12 9v6" />
      <path d="M8 21l4-6 4 6" />
    </>
  ),
  social: (
    <>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.9" />
      <path d="M16 3.1a4 4 0 0 1 0 7.8" />
    </>
  ),
  compass: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="m15.5 8.5-2 5-5 2 2-5 5-2Z" />
    </>
  ),
};

export default function SectorIcon({
  name,
  className,
}: {
  name: string;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      {PATHS[name] ?? PATHS.compass}
    </svg>
  );
}