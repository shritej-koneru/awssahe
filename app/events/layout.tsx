import type { Metadata } from "next";
import { DEFAULT_OG_IMAGE, SITE_NAME, SITE_URL } from "../lib/seo";

export const metadata: Metadata = {
  title: "Events & Workshops",
  description:
    "Explore upcoming and past AWS cloud workshops, CloudX sessions, and hands-on technical events hosted by AWS Student Builders Group at SAHE, Vijayawada.",
  alternates: {
    canonical: "/events",
  },
  openGraph: {
    title: `Events & Workshops | ${SITE_NAME}`,
    description:
      "Explore upcoming and past AWS cloud workshops, CloudX sessions, and hands-on technical events at SAHE, Vijayawada.",
    url: "/events",
    images: [
      {
        url: DEFAULT_OG_IMAGE,
        width: 1200,
        height: 1200,
        alt: SITE_NAME,
      },
    ],
  },
};

const breadcrumbJsonLd = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [
    { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
    { "@type": "ListItem", position: 2, name: "Events & Workshops", item: `${SITE_URL}/events` },
  ],
};

export default function EventsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      {children}
    </>
  );
}
