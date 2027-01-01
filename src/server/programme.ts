import "server-only";
import { and, asc, desc, eq, gte, lt, max } from "drizzle-orm";
import { cache } from "react";
import { db } from "@/db";
import {
  films,
  halls,
  shows,
  type FilmRow,
  type HallRow,
  type ShowRow,
} from "@/db/schema";
import { layoutOf } from "@/hall/layout";
import { isComing, type Film } from "@/lib/film";
import { sampleCrowd, sampleDay } from "@/lib/samples";
import { roomFor, showId, weekOf, type Show, type Week } from "@/lib/shows";
import { addDays, dayAt, moment, timeAt } from "@/lib/time";
import { getSite } from "./site";
import { soldCounts, soldSeats } from "./sold";

/** Days that can be booked, today included. */
export const DAYS_AHEAD = 7;

const publicFilm = ({ hidden: _, sample: __, imdb: ___, ...film }: FilmRow): Film => film;

/** All films on the site, newest first. */
export const getFilms = cache(async (): Promise<Film[]> => {
  const rows = await (
    await db()
  )
    .select()
    .from(films)
    .where(eq(films.hidden, false))
    .orderBy(desc(films.release), asc(films.title));
  return rows.map(publicFilm);
});

export const getFilm = async (slug: string) =>
  (await getFilms()).find((film) => film.slug === slug);

/** Films that open after a day, soonest first. The ones without a date come last. */
export const comingAfter = (all: Film[], day: string) =>
  all
    .filter((film) => isComing(film, day))
    .sort((a, b) => (a.release || "9").localeCompare(b.release || "9"));

/** The coming days in all cinemas. */
export const getWeek = cache(async (now: number): Promise<Week> => {
  const database = await db();
  const { state } = await getSite();
  if (state.sample) await addSamples(now);
  const today = dayAt(now);
  const rows = await database
    .select({ show: shows, hall: halls })
    .from(shows)
    .innerJoin(halls, eq(shows.hall, halls.id))
    .innerJoin(films, eq(shows.film, films.slug))
    .where(
      and(
        gte(shows.starts, new Date(moment(today, "00:00"))),
        lt(shows.starts, new Date(moment(addDays(today, DAYS_AHEAD), "00:00"))),
        eq(shows.closed, false),
        eq(halls.active, true),
        eq(films.hidden, false),
        state.sample ? undefined : eq(shows.sample, false),
      ),
    )
    .orderBy(asc(shows.starts), asc(halls.cinema), asc(halls.sort), asc(halls.id));
  const sold = await soldCounts(rows.map(({ show }) => show.id));
  return weekOf(
    rows.map(({ show, hall }) => publicShow(show, hall, sold.get(show.id) ?? 0)),
    now,
    DAYS_AHEAD,
  );
});

/** One show with everything that is needed to sell seats for it. */
export async function getShow(id: string) {
  // A page for a sample show can be the first thing that a new copy of the program has to do.
  const { sample } = (await getSite()).state;
  if (sample) await addSamples(Date.now());
  const [row] = await (
    await db()
  )
    .select({ show: shows, hall: halls, film: films })
    .from(shows)
    .innerJoin(halls, eq(shows.hall, halls.id))
    .innerJoin(films, eq(shows.film, films.slug))
    .where(eq(shows.id, id));
  if (!row || (row.show.sample && !sample)) return undefined;
  const { show, hall, film } = row;
  const sold = await soldSeats(id);
  /** Seats of visitors who do not exist. */
  const crowd = takenIn(show, hall);
  return {
    show: publicShow(show, hall, sold.length),
    starts: show.starts.getTime(),
    film: publicFilm(film),
    hall: { id: hall.id, name: hall.name, plan: hall.plan },
    prices: show.prices ?? hall.prices,
    closed: show.closed,
    crowd,
    taken: [...new Set([...crowd, ...sold])],
  };
}

/** Seats that only look sold, in a sample show. */
function takenIn(show: ShowRow, hall: HallRow): Set<string> {
  const starts = show.starts.getTime();
  return show.sample
    ? sampleCrowd(
        { id: show.id, day: dayAt(starts), time: timeAt(starts) },
        layoutOf(hall.plan),
      )
    : new Set();
}

function publicShow(show: ShowRow, hall: HallRow, sold: number): Show {
  const { seats } = layoutOf(hall.plan);
  const starts = show.starts.getTime();
  return {
    id: show.id,
    cinema: hall.cinema,
    hall: hall.name,
    film: show.film,
    day: dayAt(starts),
    time: timeAt(starts),
    ends: timeAt(show.ends.getTime()),
    language: show.language,
    format: show.format,
    room: roomFor(seats.length - takenIn(show, hall).size - sold, seats.length),
  };
}

/**
 * Keeps the sample halls busy: adds the days that are missing at the end of the week. Days that
 * somebody has changed in the admin panel stay as they are.
 */
export const addSamples = cache(async (now: number) => {
  const database = await db();
  const today = dayAt(now);
  const last = addDays(today, DAYS_AHEAD - 1);
  const rooms = await database
    .select({ hall: halls, until: max(shows.starts) })
    .from(halls)
    .leftJoin(shows, and(eq(shows.hall, halls.id), eq(shows.sample, true)))
    .where(and(eq(halls.sample, true), eq(halls.active, true)))
    .groupBy(halls.id)
    .orderBy(asc(halls.sort), asc(halls.id));
  const missing = rooms.filter(
    ({ until }) => !until || dayAt(new Date(until).getTime()) < last,
  );
  if (!missing.length) return;
  const all = await database.select().from(films).where(eq(films.hidden, false));
  const rows = missing.flatMap(({ hall, until }) => {
    const from = until ? addDays(dayAt(new Date(until).getTime()), 1) : today;
    return Array.from({ length: DAYS_AHEAD }, (_, i) => addDays(today, i))
      .filter((day) => day >= from)
      .flatMap((day) =>
        sampleDay(day, all, hall.cleaning, hall.sort).map(
          ({ film, time, length, language }) => {
            const starts = moment(day, time);
            return {
              id: showId(hall.id, day, time),
              hall: hall.id,
              film,
              starts: new Date(starts),
              ends: new Date(starts + length * 60_000),
              language,
              sample: true,
            };
          },
        ),
      );
  });
  if (rows.length) await database.insert(shows).values(rows).onConflictDoNothing();
});
