"use server";

import { and, count, eq, gt, inArray, lt, sql } from "drizzle-orm";
import { reader, type State } from "@/admin/state";
import { db, type Db } from "@/db";
import { films, halls, orders, shows, type Prices } from "@/db/schema";
import { KEEPS } from "@/lib/orders";
import { clash, daysBetween, plan, readTime, readTimes, type Busy } from "@/lib/planner";
import { showId } from "@/lib/shows";
import { addDays, clock, dayAt, isDay, moment, timeAt } from "@/lib/time";
import { changed } from "@/server/changed";
import { cancel, mailAll, movedBy, ordersOf } from "@/server/orders";
import { note, requireAdmin } from "@/server/sessions";

/** Trailers and advertising before the film. */
const BEFORE = 10;
const MINUTE = 60_000;
/** Nobody plans longer films, so everything that matters for a day starts within this time. */
const REACH = 12 * 60 * MINUTE;

/** Films that are in a hall around some days. Samples do not count, they make room. */
const busyIn = async (database: Db, hall: string, from: number, to: number) =>
  (
    await database
      .select({
        id: shows.id,
        starts: shows.starts,
        ends: shows.ends,
        title: films.title,
      })
      .from(shows)
      .innerJoin(films, eq(shows.film, films.slug))
      .where(
        and(
          eq(shows.hall, hall),
          eq(shows.sample, false),
          gt(shows.starts, new Date(from - REACH)),
          lt(shows.starts, new Date(to + REACH)),
        ),
      )
  ).map(({ id, starts, ends, title }) => ({
    id,
    title,
    starts: starts.getTime(),
    ends: ends.getTime(),
  }));

/** The first real time in a hall sends its samples away. */
async function makeReal(database: Db, hall: string) {
  await database.delete(shows).where(and(eq(shows.hall, hall), eq(shows.sample, true)));
  await database.update(halls).set({ sample: false }).where(eq(halls.id, hall));
}

/** Prices of their own, nothing, or a mistake. */
function pricesOf(data: FormData): Prices | null | undefined {
  const { text, number } = reader(data);
  const names = ["adult", "child", "box"] as const;
  if (names.every((name) => !text(name))) return null;
  const all = names.map((name) => number(name));
  if (all.some((price) => price === undefined || price < 0 || price > 100_000))
    return undefined;
  const [adult, child, box] = all as number[];
  return { adult, child, box };
}

/** Adds rows, and finds another id where one is used by a film that was moved. */
async function insert(
  database: Db,
  rows: Omit<typeof shows.$inferInsert, "id">[],
): Promise<void> {
  const ids = rows.map((row) =>
    showId(row.hall, dayAt(row.starts.getTime()), timeAt(row.starts.getTime())),
  );
  const used = new Set(
    (
      await database.select({ id: shows.id }).from(shows).where(inArray(shows.id, ids))
    ).map(({ id }) => id),
  );
  await database.insert(shows).values(
    rows.map((row, i) => {
      let id = ids[i];
      for (let n = 2; used.has(id); n++) id = `${ids[i]}-${n}`;
      used.add(id);
      return { ...row, id };
    }),
  );
}

const some = (left: string[]) =>
  `${left.slice(0, 3).join("; ")}${left.length > 3 ? `; and ${left.length - 3} more` : ""}`;

export async function addTimes(_: State, data: FormData): Promise<State> {
  const me = await requireAdmin("manager");
  const { text, number, list } = reader(data);
  const database = await db();
  const [[film], [hall]] = await Promise.all([
    database
      .select()
      .from(films)
      .where(eq(films.slug, text("film"))),
    database
      .select()
      .from(halls)
      .where(eq(halls.id, text("hall"))),
  ]);
  const { times, wrong } = readTimes(text("times"));
  const from = text("from");
  const to = text("to") || from;
  const minutes = number("minutes") ?? (film?.runtime ? film.runtime + BEFORE : 0);
  const prices = pricesOf(data);
  const fields: Record<string, string> = {};
  if (!film) fields.film = "Choose a film.";
  if (!hall) fields.hall = "Choose a hall.";
  if (wrong.length) fields.times = `“${wrong[0]}” is not a time. Write 7:30 pm or 19:30.`;
  else if (!times.length) fields.times = "At what time?";
  if (!isDay(from)) fields.from = "Choose a day.";
  if (!isDay(to) || to < from) fields.to = "This is before the first day.";
  if (film && (minutes < 5 || minutes > 600))
    fields.minutes = "How long is it, trailers included?";
  if (prices === undefined) fields.adult = "Fill in all three prices, or none.";
  if (Object.keys(fields).length) return { fields };

  const weekdays = list("weekdays").map(Number);
  const days = daysBetween(from, to, from === to ? [0, 1, 2, 3, 4, 5, 6] : weekdays);
  if (!days.length)
    return { error: "None of the chosen weekdays is between these days." };
  const { fits, left } = plan({
    days,
    times,
    minutes,
    cleaning: hall.cleaning,
    title: film.title,
    now: Date.now(),
    busy: await busyIn(
      database,
      hall.id,
      moment(days[0], "00:00"),
      moment(addDays(days[days.length - 1], 1), "00:00"),
    ),
  });
  if (!fits.length) return { error: `Nothing was added. ${some(left)}.` };
  await database.transaction(async (tx) => {
    await makeReal(tx as unknown as Db, hall.id);
    await insert(
      tx as unknown as Db,
      fits.map(({ starts, ends }) => ({
        hall: hall.id,
        film: film.slug,
        starts: new Date(starts),
        ends: new Date(ends),
        language: text("language", 30),
        format: text("format", 20) || "2D",
        prices,
      })),
    );
  });
  const many = fits.length === 1 ? "1 time" : `${fits.length} times`;
  await note(me, `added ${many} for ${film.title}`);
  changed();
  return {
    ok: left.length
      ? `${many} added, ${left.length} left out. ${some(left)}.`
      : `${many} added.`,
  };
}

/** Saves a time, or removes it when that button was pressed. */
export async function saveTime(state: State, data: FormData): Promise<State> {
  if (data.get("remove")) return removeTime(state, data);
  if (data.get("calloff")) return callOff(data);
  const me = await requireAdmin("manager");
  const { text, on } = reader(data);
  const database = await db();
  const [row] = await database
    .select({ show: shows, hall: halls, film: films })
    .from(shows)
    .innerJoin(halls, eq(shows.hall, halls.id))
    .innerJoin(films, eq(shows.film, films.slug))
    .where(eq(shows.id, text("id")));
  if (!row) return { error: "This time does not exist any more." };
  const { show, hall, film } = row;
  const time = readTime(text("time"));
  const prices = pricesOf(data);
  if (!time) return { fields: { time: "Write 7:30 pm or 19:30." } };
  if (prices === undefined)
    return { fields: { adult: "Fill in all three prices, or none." } };
  const before = show.starts.getTime();
  const starts = moment(dayAt(before), time);
  const ends = starts + show.ends.getTime() - before;
  const busy: (Busy & { id: string })[] = await busyIn(database, hall.id, starts, ends);
  const other = clash(
    { starts, ends },
    busy.filter(({ id }) => id !== show.id),
    hall.cleaning,
  );
  if (other)
    return {
      fields: {
        time: `${other.title} is on from ${clock(timeAt(other.starts))} to ${clock(timeAt(other.ends))}.`,
      },
    };
  await database
    .update(shows)
    .set({
      starts: new Date(starts),
      ends: new Date(ends),
      language: text("language", 30),
      format: text("format", 20) || "2D",
      prices,
      closed: !on("open"),
      // Somebody has decided this, so the samples may not change it any more.
      sample: false,
    })
    .where(eq(shows.id, show.id));
  await note(
    me,
    `changed ${film.title} on ${dayAt(before)} at ${clock(timeAt(before))}${starts === before ? "" : ` to ${clock(time)}`}`,
  );
  changed();
  if (starts === before) return { ok: "Saved. The site shows it already." };
  await movedBy(show.id, starts - before);
  const people = await ordersOf(show.id);
  return {
    ok: `Saved. ${await tell(
      people.map(({ id }) => id),
      true,
    )}`.trim(),
  };
}

/** Writes to everybody who has a ticket, and says who has to be called. */
async function tell(ids: string[], moved = false) {
  if (!ids.length) return "";
  const sent = await mailAll(ids, moved);
  const left = ids.length - sent;
  const many = (n: number) => (n === 1 ? "1 order" : `${n} orders`);
  return left
    ? `${sent ? `${many(sent)} got an email. ` : ""}Please call the people of ${many(left)}, they are in the list of orders.`
    : `${many(sent)} got an email.`;
}

/** The film is not shown. Everybody gets their money back. */
async function callOff(data: FormData): Promise<State> {
  const me = await requireAdmin("manager");
  const id = reader(data).text("id");
  const database = await db();
  // First no new orders, then the ones that are there.
  const [show] = await database
    .update(shows)
    .set({ closed: true, sample: false })
    .where(eq(shows.id, id))
    .returning();
  if (!show) return { error: "This time does not exist any more." };
  const people = await ordersOf(id);
  for (const order of people) await cancel(order.id, "The show was called off.");
  const starts = show.starts.getTime();
  await note(
    me,
    `called off ${dayAt(starts)}, ${clock(timeAt(starts))}, with ${people.length} orders`,
  );
  changed();
  return {
    ok: `Called off. ${await tell(people.map((order) => order.id))} What has to be paid back is under Orders, Pay back.`,
  };
}

async function removeTime(_: State, data: FormData): Promise<State> {
  const me = await requireAdmin("manager");
  const database = await db();
  const id = reader(data).text("id");
  const [{ live, paid }] = await database
    .select({
      live: sql<number>`count(*) filter (where ${inArray(orders.status, KEEPS)})`.mapWith(
        Number,
      ),
      paid: count(orders.paid),
    })
    .from(orders)
    .where(and(eq(orders.show, id), eq(orders.test, false)));
  if (live) return { error: "People have tickets for this time. Call it off instead." };
  if (paid)
    return {
      error:
        "Tickets were sold for this time, and they stay in your books. Switch it off instead, then visitors do not see it.",
    };
  const [gone] = await database.delete(shows).where(eq(shows.id, id)).returning();
  if (gone) {
    const starts = gone.starts.getTime();
    await note(me, `removed a time: ${dayAt(starts)}, ${clock(timeAt(starts))}`);
  }
  changed();
  return { ok: "Removed." };
}

/** The same programme on other days. */
export async function copyDay(_: State, data: FormData): Promise<State> {
  const me = await requireAdmin("manager");
  const { text, list } = reader(data);
  const [cinema, day, from, to] = ["cinema", "day", "from", "to"].map((name) =>
    text(name),
  );
  const fields: Record<string, string> = {};
  if (!isDay(from)) fields.from = "Choose a day.";
  if (!isDay(to) || to < from) fields.to = "This is before the first day.";
  if (Object.keys(fields).length) return { fields };
  const database = await db();
  const start = moment(day, "00:00");
  const rows = await database
    .select({ show: shows, hall: halls, title: films.title })
    .from(shows)
    .innerJoin(halls, eq(shows.hall, halls.id))
    .innerJoin(films, eq(shows.film, films.slug))
    .where(
      and(
        eq(halls.cinema, cinema),
        eq(shows.sample, false),
        gt(shows.starts, new Date(start - 1)),
        lt(shows.starts, new Date(moment(addDays(day, 1), "00:00"))),
      ),
    );
  if (!rows.length) return { error: "There is nothing to copy on this day yet." };
  const days = daysBetween(from, to, list("weekdays").map(Number)).filter(
    (other) => other !== day,
  );
  if (!days.length)
    return { error: "None of the chosen weekdays is between these days." };
  const made: Omit<typeof shows.$inferInsert, "id">[] = [];
  const skipped: string[] = [];
  const busy = new Map<string, Busy[]>();
  for (const { hall } of rows)
    if (!busy.has(hall.id))
      busy.set(
        hall.id,
        await busyIn(
          database,
          hall.id,
          moment(days[0], "00:00"),
          moment(addDays(days[days.length - 1], 1), "00:00"),
        ),
      );
  for (const { show, hall, title } of rows) {
    const { fits, left } = plan({
      days,
      times: [timeAt(show.starts.getTime())],
      minutes: (show.ends.getTime() - show.starts.getTime()) / MINUTE,
      cleaning: hall.cleaning,
      title,
      now: Date.now(),
      busy: busy.get(hall.id)!,
    });
    busy.get(hall.id)!.push(...fits);
    skipped.push(...left);
    const { film, language, format, prices } = show;
    made.push(
      ...fits.map(({ starts, ends }) => ({
        hall: hall.id,
        film,
        starts: new Date(starts),
        ends: new Date(ends),
        language,
        format,
        prices,
      })),
    );
  }
  if (!made.length) return { error: `Nothing was copied. ${some(skipped)}.` };
  await insert(database, made);
  await note(
    me,
    `copied ${day} to ${days.length === 1 ? days[0] : `${days.length} days`}`,
  );
  changed();
  return {
    ok: `${made.length} times added${skipped.length ? `, ${skipped.length} left out. ${some(skipped)}` : ""}.`,
  };
}
