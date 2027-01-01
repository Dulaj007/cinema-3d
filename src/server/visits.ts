import "server-only";
import { and, count, countDistinct, eq, gte, inArray, lt, sql } from "drizzle-orm";
import { db } from "@/db";
import { films, orders, shows, visits } from "@/db/schema";
import { STEPS, reached, type Step } from "@/lib/steps";
import { addDays, dayAt, moment } from "@/lib/time";
import { getSite } from "./site";

/** One step of one visitor. The same step counts once a day. */
export async function keepStep(visitor: string, step: Step, film: string) {
  const database = await db();
  if (film) {
    const [known] = await database
      .select({ slug: films.slug })
      .from(films)
      .where(eq(films.slug, film));
    if (!known) return;
  }
  // Only the visit itself is about no film.
  if ((step === "visit") !== !film) return;
  await database
    .insert(visits)
    .values({ day: dayAt(Date.now()), visitor, film, step: STEPS.indexOf(step) })
    .onConflictDoNothing();
}

export const dropVisitor = async (visitor: string) => {
  await (await db()).delete(visits).where(eq(visits.visitor, visitor));
};

/** Nobody needs to know after a year what somebody has looked at. */
export const dropOldVisits = async () => {
  await (
    await db()
  )
    .delete(visits)
    .where(lt(visits.day, addDays(dayAt(Date.now()), -400)));
};

const LOOKS = STEPS.length - 1;

export interface FilmNumbers {
  slug: string;
  title: string;
  /** People who got at least so far, from a look at the film to the ticket. */
  people: number[];
  /** Seats of all orders, also of people who did not want to be counted. */
  seats: number;
}

/** What happened in the last days, for all films or for one. */
export async function numbers(days: number, film = "") {
  const database = await db();
  const today = dayAt(Date.now());
  const first = addDays(today, 1 - days);
  const { sample } = (await getSite()).state;
  const since = gte(visits.day, first);

  const last = database
    .select({
      film: visits.film,
      visitor: visits.visitor,
      step: sql<number>`max(${visits.step})`.mapWith(Number).as("last"),
    })
    .from(visits)
    .where(and(since, gte(visits.step, 1)))
    .groupBy(visits.film, visits.visitor)
    .as("last");
  const furthest = database
    .select({
      visitor: last.visitor,
      step: sql<number>`max(${last.step})`.mapWith(Number).as("furthest"),
    })
    .from(last)
    .groupBy(last.visitor)
    .as("furthest");
  const [byFilm, overall, perDay, [visitors], sold, titles] = await Promise.all([
    database
      .select({ film: last.film, step: last.step, n: count() })
      .from(last)
      .groupBy(last.film, last.step),
    database
      .select({ step: furthest.step, n: count() })
      .from(furthest)
      .groupBy(furthest.step),
    database
      .select({ day: visits.day, n: countDistinct(visits.visitor) })
      .from(visits)
      .where(and(since, film ? eq(visits.film, film) : undefined))
      .groupBy(visits.day),
    database
      .select({ n: countDistinct(visits.visitor) })
      .from(visits)
      .where(and(since, film ? eq(visits.film, film) : undefined)),
    database
      .select({
        film: shows.film,
        seats: sql<number>`sum(array_length(${orders.seats}, 1))`.mapWith(Number),
      })
      .from(orders)
      .innerJoin(shows, eq(orders.show, shows.id))
      .where(
        and(
          inArray(orders.status, ["paid", "booked"]),
          eq(orders.test, sample),
          gte(orders.created, new Date(moment(first, "00:00"))),
        ),
      )
      .groupBy(shows.film),
    database.select({ slug: films.slug, title: films.title }).from(films),
  ]);

  const ladder = (rows: { step: number; n: number }[]) => {
    const steps = Array<number>(LOOKS).fill(0);
    for (const { step, n } of rows) if (step) steps[step - 1] += n;
    return reached(steps);
  };
  const seats = new Map(sold.map((row) => [row.film, row.seats]));
  const all: FilmNumbers[] = titles
    .map(({ slug, title }) => ({
      slug,
      title,
      people: ladder(byFilm.filter((row) => row.film === slug)),
      seats: seats.get(slug) ?? 0,
    }))
    .filter(({ people, seats }) => people[0] || seats)
    .sort((a, b) => b.people[0] - a.people[0] || b.seats - a.seats);
  const counts = new Map(perDay.map(({ day, n }) => [day, n]));
  return {
    visitors: visitors.n,
    people: film
      ? (all.find(({ slug }) => slug === film)?.people ?? ladder([]))
      : ladder(overall),
    days: Array.from({ length: days }, (_, i) => addDays(first, i)).map((day) => ({
      day,
      n: counts.get(day) ?? 0,
    })),
    films: all,
  };
}
