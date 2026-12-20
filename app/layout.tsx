import type { Metadata } from "next";
import { Bebas_Neue, Space_Grotesk } from "next/font/google";
import "./globals.css";
import BackgroundGraphics from "./components/BackgroundGraphics";
import CustomCursor from "./components/CustomCursor";
import { brandData } from "./lib/brand";
import { DEFAULT_OG_IMAGE, SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "./lib/seo";

const display = Bebas_Neue({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-display",
});

const body = Space_Grotesk({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-body",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: SITE_NAME,
    template: `%s | ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  keywords: [
    "AWS Student Builders Group",
    "AWS SAHE",
    "AWS Student Builder Club",
    "SAHE Vijayawada",
    "Siddhartha Academy of Higher Education",
    "AWS CloudX Workshop",
    "AWS Cloud Club Vijayawada",
    "Cloud Computing SAHE",
    "awssahe.in",
  ],
  authors: [{ name: brandData.name, url: SITE_URL }],
  creator: brandData.name,
  publisher: brandData.name,
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "en_IN",
    url: SITE_URL,
    siteName: SITE_NAME,
    title: SITE_NAME,
    description: SITE_DESCRIPTION,
    images: [
      {
        url: DEFAULT_OG_IMAGE,
        width: 1200,
        height: 1200,
        alt: SITE_NAME,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_NAME,
    description: SITE_DESCRIPTION,
    images: [DEFAULT_OG_IMAGE],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  verification: {
    google: "gtjEJZZdEj-G0Q-uDGARuOUtRRP6ng9NAHcLYew2p4Q",
  },
};

const organizationJsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "EducationalOrganization",
      "@id": `${SITE_URL}/#organization`,
      name: SITE_NAME,
      alternateName: ["AWS SAHE", "AWS Student Builder Club SAHE", "AWS SBG SAHE"],
      url: SITE_URL,
      logo: `${SITE_URL}${DEFAULT_OG_IMAGE}`,
      image: `${SITE_URL}${DEFAULT_OG_IMAGE}`,
      description: SITE_DESCRIPTION,
      parentOrganization: {
        "@type": "CollegeOrUniversity",
        name: "Siddhartha Academy of Higher Education (SAHE)",
        address: {
          "@type": "PostalAddress",
          addressLocality: "Vijayawada",
          addressRegion: "Andhra Pradesh",
          addressCountry: "IN",
        },
      },
      address: {
        "@type": "PostalAddress",
        addressLocality: "Vijayawada",
        addressRegion: "Andhra Pradesh",
        addressCountry: "IN",
      },
      sameAs: [
        brandData.social.meetup,
        brandData.social.instagram,
        brandData.social.linkedin,
      ],
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: SITE_URL,
      name: SITE_NAME,
      description: SITE_DESCRIPTION,
      publisher: { "@id": `${SITE_URL}/#organization` },
    },
    {
      "@type": "SiteNavigationElement",
      name: ["Home", "Events & Workshops", "Team & Leadership", "AWS CloudX Workshop"],
      url: [
        SITE_URL,
        `${SITE_URL}/events`,
        `${SITE_URL}/team`,
        `${SITE_URL}/events/aws-cloudx-workshop`,
      ],
    },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`${display.variable} ${body.variable} h-full`}
    >
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
      </head>
      <body className="min-h-full bg-black text-white relative" suppressHydrationWarning>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd) }}
        />
        <CustomCursor />
        <div className="grain-overlay" aria-hidden="true" />
        <BackgroundGraphics />
        <div className="relative z-10">{children}</div>
      </body>
    </html>
  );
}
