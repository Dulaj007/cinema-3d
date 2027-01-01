import { isComing } from "@/lib/film";
import { rightNow } from "@/lib/time";
import type { Programme } from "@/components/quick-book";
import { getFilms, getWeek } from "@/server/programme";

/** The films and times of the coming days, for the window that books from every page. */
export async function GET() {
  const now = rightNow();
  const [films, week] = await Promise.all([getFilms(), getWeek(now)]);
  const playing = new Set(week.flatMap(({ shows }) => shows.map(({ film }) => film)));
  const answer: Programme = {
    now,
    week,
    // What is on already comes before the films that open in the middle of the week.
    films: films
      .filter(({ slug }) => playing.has(slug))
      .sort((a, b) => Number(isComing(a, week[0].day)) - Number(isComing(b, week[0].day)))
      .map(({ slug, title, poster, wide, accent, runtime, rating }) => ({
        slug,
        title,
        poster: poster || wide,
        accent,
        runtime,
        rating,
      })),
  };
  return Response.json(answer, { headers: { "Cache-Control": "no-store" } });
}
