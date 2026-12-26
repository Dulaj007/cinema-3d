import type { MetadataRoute } from "next";
import { PREVIEW, SITE_URL } from "@/data/cinema";
import { films, picture } from "@/data/films";

export default function sitemap(): MetadataRoute.Sitemap {
  const pages = [
    "",
    "/movies",
    "/hall",
    "/visit",
    "/help",
    ...(PREVIEW ? [] : ["/schedule"]),
  ];
  return [
    ...pages.map((path) => ({
      url: `${SITE_URL}${path}`,
      changeFrequency: path === "/hall" ? ("yearly" as const) : ("daily" as const),
    })),
    ...films.map((film) => ({
      url: `${SITE_URL}/movies/${film.slug}`,
      changeFrequency: "daily" as const,
      images: [`${SITE_URL}${picture(film, "poster")}`],
    })),
  ];
}
