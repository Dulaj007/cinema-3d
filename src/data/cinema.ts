/**
 * Everything the site says about the cinema.
 *
 * Sources are listed in docs/FACTS.md, together with the facts that the owner still has to
 * confirm. Nothing here is made up: what is not known is not on the site.
 */
export const cinema = {
  name: "Misty Lite 3D Cinema",
  short: "Misty Lite",
  town: "Nawalapitiya",
  address: ["Super Commercial Complex, 3rd floor", "Nawalapitiya, Central Province"],
  geo: { lat: 7.0181561, lng: 80.4927826 },
  directions: "https://maps.app.goo.gl/dVsQGZuLFUVaD8FH8",
  phone: {
    label: "070 473 2132",
    href: "tel:+94704732132",
    international: "+94704732132",
  },
  whatsapp: "https://chat.whatsapp.com/FMVGnUYfIMh3y4MBYp9TNZ",
  chain: {
    name: "Lite Cinemas",
    site: "https://www.litecinemas.lk",
    phone: {
      label: "011 251 9787",
      href: "tel:+94112519787",
      hours: "Monday to Friday, 9 AM to 5 PM",
    },
    email: "info@litecinemas.lk",
  },
  social: [
    { name: "Facebook", href: "https://www.facebook.com/info.litecinemas" },
    { name: "Instagram", href: "https://www.instagram.com/lite.cinemas" },
    { name: "TikTok", href: "https://www.tiktok.com/@litecinemas" },
  ],
  equipment: ["2K projection", "Dolby 7.1 sound", "3D films", "Air conditioning"],
} as const;

/** Prices in rupees, from the seat map of the cinema. A couple box is always sold as a whole. */
export const PRICES = { adult: 800, child: 400, box: 1800 } as const;

/** People per booking. */
export const MAX_PARTY = 8;

/**
 * The site is a proposal until the cinema says yes. As long as this is true, show times and
 * taken seats are samples, every ticket says so, and search engines do not list the times.
 * Set NEXT_PUBLIC_LIVE=1 once real data is connected (docs/GO-LIVE.md).
 */
export const PREVIEW = process.env.NEXT_PUBLIC_LIVE !== "1";

export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : "http://localhost:3000")
).replace(/\/$/, "");

export const rupees = (amount: number) =>
  `Rs. ${String(amount).replace(/\B(?=(\d{3})+$)/g, ",")}`;
