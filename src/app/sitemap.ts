import type { MetadataRoute } from "next";
import { picture } from "@/lib/film";
import { getMenu, getOffers } from "@/server/extras";
import { getFilms } from "@/server/programme";
import { getSite } from "@/server/site";
import { SITE_URL } from "@/server/url";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [{ state }, films, menu, offers] = await Promise.all([
    getSite(),
    getFilms(),
    getMenu(),
    getOffers(),
  ]);
  const pages = [
    "",
    "/movies",
    "/hall",
    ...(menu.length + offers.length ? ["/food"] : []),
    "/visit",
    "/help",
    ...(state.sample ? [] : ["/schedule"]),
  ];
  return [
    ...pages.map((path) => ({
      url: `${SITE_URL}${path}`,
      changeFrequency: path === "/hall" ? ("yearly" as const) : ("daily" as const),
    })),
    ...films.map((film) => ({
      url: `${SITE_URL}/movies/${film.slug}`,
      changeFrequency: "daily" as const,
      images: [new URL(picture(film, "poster"), SITE_URL).href],
    })),
  ];
}
