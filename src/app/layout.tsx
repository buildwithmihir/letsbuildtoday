import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, Manrope } from "next/font/google";
import "./globals.css";

const display = Plus_Jakarta_Sans({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  display: "swap",
});

const body = Manrope({
  variable: "--font-body",
  subsets: ["latin"],
  display: "swap",
});

// The public address of the main site (used for absolute links in previews)
const ROOT = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "localhost:3000";
const SITE_URL = `${ROOT.startsWith("localhost") ? "http" : "https"}://${ROOT}`;

const TITLE = "Let’s Build Today | A Youth-Led Initiative";
const DESCRIPTION =
  "Let’s Build Today is a youth-led initiative bringing people together to identify real-world challenges, develop practical solutions and take action for a better tomorrow.";

// shown in browser tabs and when a link is shared on WhatsApp, Facebook or X
const LOGO = {
  url: "/images/logo-mark.png",
  width: 507,
  height: 700,
  alt: "Let’s Build Today logo",
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: TITLE,
    template: "%s | Let’s Build Today",
  },
  description: DESCRIPTION,
  applicationName: "Let’s Build Today",
  icons: {
    icon: "/images/logo-mark.png",
    apple: "/images/logo-mark.png",
  },
  openGraph: {
    type: "website",
    siteName: "Let’s Build Today",
    title: TITLE,
    description: DESCRIPTION,
    locale: "en_IN",
    images: [LOGO],
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
    images: [LOGO.url],
  },
};

export const viewport: Viewport = {
  themeColor: "#faf6f1",
  width: "device-width",
  initialScale: 1,
};

// Helps Google understand who is behind the website
const organization = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: "Let’s Build Today",
  url: SITE_URL,
  logo: `${SITE_URL}/images/logo-mark.png`,
  description: DESCRIPTION,
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <body className="antialiased">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(organization).replace(/</g, "\\u003c"),
          }}
        />
        {children}
      </body>
    </html>
  );
}
