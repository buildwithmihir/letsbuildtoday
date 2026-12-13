import type { NextConfig } from "next";

// Headers sent with every page. They switch off common browser-side attacks.
const securityHeaders = [
  // browsers must not guess file types
  { key: "X-Content-Type-Options", value: "nosniff" },
  // the site can never be shown inside another site's frame (clickjacking)
  { key: "X-Frame-Options", value: "DENY" },
  // only send the site name, not the full address, to other sites
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // switch off browser features we never use
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=()",
  },
  // always use HTTPS (only has an effect on the live https site)
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains",
  },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;