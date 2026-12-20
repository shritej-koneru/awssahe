import { notFound } from "next/navigation";
import type { Metadata } from "next";
import EventDetail from "../../components/EventDetail";
import { getEventById, getEventIds } from "../../lib/events";
import { DEFAULT_OG_IMAGE, SITE_NAME, SITE_URL } from "../../lib/seo";

export const dynamicParams = false;

export function generateStaticParams() {
  return getEventIds().map((id) => ({ id }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const event = getEventById(id);

  if (!event) {
    return { title: "Event not found — AWS Student Builders Group" };
  }

  const ogImage = event.gallery?.[0]?.src
    ? event.gallery[0].src.replace("/images/events/cloudx/4x3/", "/images/events/cloudx/")
    : DEFAULT_OG_IMAGE;

  return {
    title: event.title,
    description: event.tagline,
    alternates: {
      canonical: `/events/${event.id}`,
    },
    openGraph: {
      type: "article",
      title: `${event.title} | ${SITE_NAME}`,
      description: event.tagline,
      url: `/events/${event.id}`,
      images: [
        {
          url: ogImage,
          alt: `${event.title} — ${SITE_NAME}`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: `${event.title} | ${SITE_NAME}`,
      description: event.tagline,
      images: [ogImage],
    },
  };
}

export default async function EventPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const event = getEventById(id);

  if (!event) {
    notFound();
  }

  const ogImage = event.gallery?.[0]?.src
    ? event.gallery[0].src.replace("/images/events/cloudx/4x3/", "/images/events/cloudx/")
    : DEFAULT_OG_IMAGE;

  const eventJsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Event",
        name: event.title,
        description: event.tagline,
        image: [`${SITE_URL}${ogImage}`],
        startDate: "2026-08-20T09:00:00+05:30",
        endDate: "2026-08-29T16:30:00+05:30",
        eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
        eventStatus: "https://schema.org/EventScheduled",
        location: {
          "@type": "Place",
          name: event.venue,
          address: {
            "@type": "PostalAddress",
            addressLocality: "Vijayawada",
            addressRegion: "Andhra Pradesh",
            addressCountry: "IN",
          },
        },
        ...(event.speaker
          ? {
              performer: {
                "@type": "Person",
                name: event.speaker.name,
                description: event.speaker.tagline,
              },
            }
          : {}),
        organizer: {
          "@type": "Organization",
          name: event.organizer,
          url: SITE_URL,
        },
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "INR",
          availability: "https://schema.org/InStock",
          url: `${SITE_URL}/events/${event.id}`,
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
          { "@type": "ListItem", position: 2, name: "Events", item: `${SITE_URL}/events` },
          { "@type": "ListItem", position: 3, name: event.title, item: `${SITE_URL}/events/${event.id}` },
        ],
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(eventJsonLd) }}
      />
      <EventDetail event={event} />
    </>
  );
}
