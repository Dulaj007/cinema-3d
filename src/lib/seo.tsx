import { SITE_URL, cinema } from "@/data/cinema";
import { SEATS } from "@/hall/layout";

/** Facts for search engines. */
export function JsonLd({ data }: { data: object }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}

export const cinemaFacts = () => ({
  "@context": "https://schema.org",
  "@type": "MovieTheater",
  "@id": `${SITE_URL}/#cinema`,
  name: cinema.name,
  url: SITE_URL,
  image: `${SITE_URL}/views/hall.webp`,
  telephone: cinema.phone.international,
  screenCount: 1,
  maximumAttendeeCapacity: SEATS.length,
  address: {
    "@type": "PostalAddress",
    streetAddress: cinema.address[0],
    addressLocality: cinema.town,
    addressRegion: "Central Province",
    addressCountry: "LK",
  },
  geo: { "@type": "GeoCoordinates", latitude: cinema.geo.lat, longitude: cinema.geo.lng },
  hasMap: cinema.directions,
  parentOrganization: {
    "@type": "Organization",
    name: cinema.chain.name,
    url: cinema.chain.site,
  },
});
