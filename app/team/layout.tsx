import type { Metadata } from "next";
import { DEFAULT_OG_IMAGE, SITE_NAME, SITE_URL } from "../lib/seo";

export const metadata: Metadata = {
  title: "Team & Leadership",
  description:
    "Meet the faculty coordinators, student captains, and department leads of the AWS Student Builders Group at Siddhartha Academy of Higher Education (SAHE), Vijayawada.",
  alternates: {
    canonical: "/team",
  },
  openGraph: {
    title: `Team & Leadership | ${SITE_NAME}`,
    description:
      "Meet the faculty coordinators, student captains, and department leads of the AWS Student Builders Group at SAHE, Vijayawada.",
    url: "/team",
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
    { "@type": "ListItem", position: 2, name: "Team & Leadership", item: `${SITE_URL}/team` },
  ],
};

export default function TeamLayout({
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
