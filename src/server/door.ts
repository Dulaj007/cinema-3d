import "server-only";
import {
  and,
  asc,
  count,
  eq,
  gt,
  gte,
  isNotNull,
  isNull,
  lt,
  or,
  sql,
  sum,
} from "drizzle-orm";
import { db } from "@/db";
import { cinemas, films, halls, orderSeats, orders, shows } from "@/db/schema";
import { layoutOf } from "@/hall/layout";
import { foodNames } from "@/lib/extras";
import { codeIn } from "@/lib/orders";
import { seatNames } from "@/lib/seats";
import { addDays, dayAt, moment, rightNow } from "@/lib/time";
import { orderFull, whenOf, type FullOrder } from "./orders";
import { addSamples } from "./programme";
import { getSite } from "./site";
import { soldCounts } from "./sold";

const HOUR = 3_600_000;

/**
 * in:      come in
 * again:   somebody has come in with this ticket already
 * pay:     reserved, and not paid yet
 * other:   valid, but for another film or day
 * gone:    cancelled, or not paid in time
 * sample:  made without a real order
 * unknown: this code was never sold
 */
export type Result = "in" | "again" | "pay" | "other" | "gone" | "sample" | "unknown";

export interface Checked {
  result: Result;
  code: string;
  film?: string;
  when?: string;
  where?: string;
  seats?: string;
  people?: number;
  name?: string;
  /** What they have ordered to eat. */
  food?: string;
  /** Somebody brings it. */
  toSeat?: boolean;
  /** Rupees that are still to pay. */
  due?: number;
  /** When somebody came in with it. */
  used?: number;
  test?: boolean;
}

const about = (full: FullOrder): Omit<Checked, "result"> => {
  const { order, show, hall, film, cinema } = full;
  return {
    code: order.id,
    film: film.title,
    when: whenOf(show.starts),
    where: `${cinema.short}, ${hall.name}`,
    seats: seatNames(order.seats.map((id) => ({ id }))),
    people: order.party.adults + order.party.children,
    name: order.name,
    food: (!order.served && foodNames(order.lines)) || undefined,
    used: order.used?.getTime(),
    test: order.test,
    ...(order.status === "booked" && { due: order.total }),
  };
};

/** Where the door is: one show, or everything of today in a cinema. */
export interface Place {
  cinema: string;
  show?: string;
}

/** Reads a ticket and counts it once. `anyway` lets somebody in who came to another film. */
export async function check(
  text: string,
  place: Place,
  anyway = false,
): Promise<Checked> {
  const code = codeIn(text);
  const sample = /^SAMPLE\b/i.test(text.trim());
  const full = code ? await orderFull(code, "id") : undefined;
  if (!full)
    return { result: sample ? "sample" : "unknown", code: code || text.slice(0, 40) };
  const { order, show, hall } = full;
  const { state, food } = await getSite();
  const facts = { ...about(full), toSeat: food.way === "seat" };
  // A test ticket opens the door only as long as the whole site is a test.
  if (order.test && !state.sample) return { result: "sample", ...facts };
  if (order.status !== "paid" && order.status !== "booked")
    return { result: "gone", ...facts };
  if (order.used) return { result: "again", ...facts };
  const now = Date.now();
  const starts = show.starts.getTime();
  const today =
    dayAt(starts) === dayAt(now) || (starts < now && show.ends.getTime() > now);
  const here = place.show
    ? place.show === show.id
    : place.cinema === hall.cinema && today;
  if (!here && !anyway) return { result: "other", ...facts };
  if (order.status === "booked") return { result: "pay", ...facts };
  // Two people at two doors can show the same ticket in the same second. One of them gets in.
  const [first] = await (
    await db()
  )
    .update(orders)
    .set({ used: new Date(now) })
    .where(and(eq(orders.id, order.id), isNull(orders.used)))
    .returning({ id: orders.id });
  return first ? { result: "in", ...facts, used: now } : { result: "again", ...facts };
}

/** Somebody pressed the wrong button. */
export const undo = async (code: string) => {
  await (
    await db()
  )
    .update(orders)
    .set({ used: null })
    .where(and(eq(orders.id, code), isNotNull(orders.used)));
};

/** Shows of a day with what is sold and who is inside. */
export async function showsOf(cinema: string, day: string) {
  const { sample } = (await getSite()).state;
  if (sample) await addSamples(rightNow());
  const database = await db();
  const from = moment(day, "00:00");
  const rows = await database
    .select({ show: shows, hall: halls, film: films.title })
    .from(shows)
    .innerJoin(halls, eq(shows.hall, halls.id))
    .innerJoin(films, eq(shows.film, films.slug))
    .where(
      and(
        eq(halls.cinema, cinema),
        eq(shows.closed, false),
        sample ? undefined : eq(shows.sample, false),
        // The last film of yesterday may still be on.
        day === dayAt(Date.now())
          ? gt(shows.ends, new Date(Math.min(from, Date.now() - HOUR)))
          : gte(shows.starts, new Date(from)),
        lt(shows.starts, new Date(moment(addDays(day, 1), "00:00"))),
      ),
    )
    .orderBy(asc(shows.starts), asc(halls.sort));
  const ids = rows.map(({ show }) => show.id);
  const [sold, came] = await Promise.all([soldCounts(ids), insideCounts(cinema)]);
  return rows.map(({ show, hall, film }) => ({
    id: show.id,
    film,
    hall: hall.name,
    starts: show.starts.getTime(),
    ends: show.ends.getTime(),
    language: show.language,
    seats: layoutOf(hall.plan).seats.length,
    sold: sold.get(show.id) ?? 0,
    inside: came.get(show.id) ?? 0,
  }));
}

/** Seats of people who have come in, by show. */
async function insideCounts(cinema: string) {
  const rows = await (
    await db()
  )
    .select({ show: orders.show, n: count() })
    .from(orderSeats)
    .innerJoin(orders, eq(orderSeats.order, orders.id))
    .innerJoin(shows, eq(orders.show, shows.id))
    .innerJoin(halls, eq(shows.hall, halls.id))
    .where(
      and(
        eq(halls.cinema, cinema),
        isNotNull(orders.used),
        gt(shows.ends, new Date(Date.now() - 24 * HOUR)),
      ),
    )
    .groupBy(orders.show);
  return new Map(rows.map(({ show, n }) => [show, n]));
}

/**
 * Food that people have ordered for the films of a day, the next film on top. Reserved orders are
 * in it too, because they are paid at the same counter.
 */
export async function foodOf(cinema: string, day: string) {
  const { sample } = (await getSite()).state;
  const rows = await (
    await db()
  )
    .select({ order: orders, starts: shows.starts, film: films.title, hall: halls.name })
    .from(orders)
    .innerJoin(shows, eq(orders.show, shows.id))
    .innerJoin(halls, eq(shows.hall, halls.id))
    .innerJoin(films, eq(shows.film, films.slug))
    .where(
      and(
        eq(halls.cinema, cinema),
        gte(shows.starts, new Date(moment(day, "00:00"))),
        lt(shows.starts, new Date(moment(addDays(day, 1), "00:00"))),
        sql`${orders.lines} @> '[{"kind":"food"}]'::jsonb`,
        // A test only matters as long as everything is a test.
        eq(orders.test, sample),
        or(
          eq(orders.status, "paid"),
          and(eq(orders.status, "booked"), gt(orders.until, new Date())),
        ),
      ),
    )
    .orderBy(asc(shows.starts), asc(orders.created));
  return rows.map(({ order, starts, film, hall }) => ({
    code: order.id,
    seats: seatNames(order.seats.map((id) => ({ id }))),
    name: order.name,
    food: order.lines.filter(({ kind }) => kind === "food"),
    film,
    hall,
    starts: starts.getTime(),
    due: order.status === "booked" ? order.total : 0,
    inside: Boolean(order.used),
    served: order.served?.getTime(),
  }));
}
export type FoodOrder = Awaited<ReturnType<typeof foodOf>>[number];

/** Cinemas that the door and the till can choose. */
export const openCinemas = async () =>
  (await db())
    .select({ id: cinemas.id, short: cinemas.short })
    .from(cinemas)
    .where(eq(cinemas.active, true))
    .orderBy(asc(cinemas.sort), asc(cinemas.name));

/** What came in today, and what has to go out. Tests only count while everything is a test. */
export async function today(test: boolean) {
  const from = new Date(moment(dayAt(Date.now()), "00:00"));
  const database = await db();
  const [[paid], [back], [booked]] = await Promise.all([
    database
      .select({
        orders: count(),
        seats: sql<number>`coalesce(sum(array_length(${orders.seats}, 1)), 0)`.mapWith(
          Number,
        ),
        money: sum(orders.total).mapWith(Number),
      })
      .from(orders)
      .where(
        and(eq(orders.status, "paid"), eq(orders.test, test), gte(orders.paid, from)),
      ),
    database
      .select({ n: count(), money: sum(orders.total).mapWith(Number) })
      .from(orders)
      .where(eq(orders.status, "refund")),
    database
      .select({ n: count() })
      .from(orders)
      .where(
        and(
          eq(orders.status, "booked"),
          eq(orders.test, test),
          gt(orders.until, new Date()),
        ),
      ),
  ]);
  return { paid, back, booked: booked.n };
}
