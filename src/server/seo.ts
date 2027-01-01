import "server-only";
import type { Cinema } from "@/lib/cinema";
import { links, tel, type Site } from "@/lib/site";
import { SITE_URL } from "./url";

/** The cinemas, for search engines. */
export const cinemaFacts = (site: Site, cinemas: Cinema[]) => ({
  "@context": "https://schema.org",
  "@graph": cinemas.map((cinema) => ({
    "@type": "MovieTheater",
    "@id": `${SITE_URL}/#${cinema.id}`,
    name: cinema.name,
    url: SITE_URL,
    image: `${SITE_URL}/views/hall.webp`,
    ...(cinema.phone && { telephone: tel(cinema.phone).slice(4) }),
    screenCount: cinema.halls.length,
    maximumAttendeeCapacity: cinema.halls.reduce((sum, hall) => sum + hall.seats, 0),
    address: {
      "@type": "PostalAddress",
      streetAddress: cinema.address[0],
      addressLocality: cinema.town,
      ...(cinema.region && { addressRegion: cinema.region }),
      addressCountry: "LK",
    },
    ...(cinema.lat &&
      cinema.lng && {
        geo: { "@type": "GeoCoordinates", latitude: cinema.lat, longitude: cinema.lng },
      }),
    ...(cinema.directions && { hasMap: cinema.directions }),
    parentOrganization: {
      "@type": "Organization",
      name: site.name.name,
      url: SITE_URL,
      sameAs: links(site.contact.social).map(({ href }) => href),
    },
  })),
});
