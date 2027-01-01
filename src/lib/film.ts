/** A film, as the site shows it. */
export interface Film {
  slug: string;
  title: string;
  /** First day in the cinema, "2026-12-26". */
  release: string;
  /** Minutes. Missing while the distributor has not said. */
  runtime: number | null;
  rating: string;
  languages: string[];
  genres: string[];
  director: string;
  cast: string[];
  line: string;
  story: string;
  /** Strongest colour of poster and still, made readable on a dark page. */
  accent: string;
  /** Part of the wide still that has to stay visible on narrow screens. */
  focus: string;
  poster: string;
  wide: string;
  screen: string;
  seat: string;
  og: string;
  trailer: string;
  country: string;
}

/**
 * poster: 720 x 1080. wide: a still, 16 : 9. screen: the same still as wide as the screen of the
 * hall. seat: the film in the hall, seen from a seat. Films that come from the admin panel have
 * no photograph of the hall, so they show the still.
 */
export const picture = (film: Film, kind: "poster" | "wide" | "screen" | "seat") =>
  film[kind] || film.wide || film.poster || "/views/hall.webp";
