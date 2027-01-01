import { and, asc, count, eq, gte, lt } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { Form, Submit, Switch, Text } from "@/admin/form";
import { Badge, Card, Chips, Head, Nothing } from "@/admin/parts";
import { AddTimes, CopyDay, OwnPrices } from "@/admin/times";
import { db } from "@/db";
import { cinemas, films, halls, shows } from "@/db/schema";
import {
  addDays,
  clock,
  dayAt,
  isDay,
  moment,
  monthDay,
  rightNow,
  timeAt,
  weekday,
} from "@/lib/time";
import { addSamples } from "@/server/programme";
import { requireAdmin } from "@/server/sessions";
import { getSite } from "@/server/site";
import { soldCounts } from "@/server/sold";
import { saveTime } from "./actions";

export const metadata: Metadata = { title: "Show times" };

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ cinema?: string; day?: string }>;
}) {
  await requireAdmin("manager");
  const wanted = await searchParams;
  const database = await db();
  const today = dayAt(rightNow());
  const { sample } = (await getSite()).state;
  if (sample) await addSamples(rightNow());
  const day = wanted.day && isDay(wanted.day) ? wanted.day : today;
  const at = (one: string) => new Date(moment(one, "00:00"));
  const places = await database
    .select()
    .from(cinemas)
    .orderBy(asc(cinemas.sort), asc(cinemas.name));
  const cinema = places.find(({ id }) => id === wanted.cinema) ?? places[0];
  if (!cinema)
    return (
      <>
        <Head title="Show times" />
        <Nothing>Add a cinema and a hall first.</Nothing>
      </>
    );
  const start = day < today || day > addDays(today, 13) ? day : today;
  const days = Array.from({ length: 14 }, (_, i) => addDays(start, i));
  const [rooms, list, all, rows] = await Promise.all([
    database
      .select()
      .from(halls)
      .where(eq(halls.cinema, cinema.id))
      .orderBy(asc(halls.sort), asc(halls.name)),
    database
      .select({ show: shows, title: films.title })
      .from(shows)
      .innerJoin(films, eq(shows.film, films.slug))
      .innerJoin(halls, eq(shows.hall, halls.id))
      .where(
        and(
          eq(halls.cinema, cinema.id),
          sample ? undefined : eq(shows.sample, false),
          gte(shows.starts, at(day)),
          lt(shows.starts, at(addDays(day, 1))),
        ),
      )
      .orderBy(asc(shows.starts)),
    database
      .select()
      .from(films)
      .where(eq(films.hidden, false))
      .orderBy(asc(films.title)),
    database
      .select({ starts: shows.starts, n: count() })
      .from(shows)
      .innerJoin(halls, eq(shows.hall, halls.id))
      .where(
        and(
          eq(halls.cinema, cinema.id),
          sample ? undefined : eq(shows.sample, false),
          gte(shows.starts, at(start)),
          lt(shows.starts, at(addDays(start, 14))),
        ),
      )
      .groupBy(shows.starts),
  ]);
  const sold = await soldCounts(list.map(({ show }) => show.id));
  const perDay = new Map<string, number>();
  for (const { starts, n } of rows) {
    const key = dayAt(starts.getTime());
    perDay.set(key, (perDay.get(key) ?? 0) + n);
  }
  const href = (values: { cinema?: string; day?: string }) =>
    `/admin/times?${new URLSearchParams({ cinema: cinema.id, day, ...values })}`;
  // Films that can be shown come first, and the newest of them on top.
  const choices = all
    .filter((film) => film.release && film.release <= addDays(day, 30))
    .sort((a, b) => b.release.localeCompare(a.release))
    .concat(all.filter((film) => !film.release || film.release > addDays(day, 30)))
    .map(({ slug, title, runtime, languages }) => ({ slug, title, runtime, languages }));

  return (
    <>
      <Head title="Show times">
        Visitors see the next seven days. You can plan as far ahead as you like.
      </Head>
      <Chips
        label="Cinema"
        now={cinema.id}
        items={places.map(({ id, short }) => ({
          key: id,
          label: short,
          href: href({ cinema: id }),
        }))}
      />
      <nav
        aria-label="Day"
        className="no-scrollbar -mx-4 mb-5 flex gap-1.5 overflow-x-auto px-4 md:mx-0 md:px-0"
      >
        {days.map((one) => (
          <Link
            key={one}
            href={href({ day: one })}
            aria-current={one === day ? "date" : undefined}
            className="bg-panel aria-[current]:bg-ember aria-[current]:text-night grid min-w-16 shrink-0 justify-items-center rounded-2xl px-3 py-2.5 text-[13px]"
          >
            <span>{one === today ? "Today" : weekday(one, true)}</span>
            <span className="font-display text-xl font-bold">{Number(one.slice(8))}</span>
            <span className={one === day ? "" : "text-faint"}>
              {perDay.get(one) ?? 0} times
            </span>
          </Link>
        ))}
      </nav>

      <div className="grid items-start gap-4 md:gap-5 lg:grid-cols-[1fr_22rem]">
        <div className="grid gap-4 md:gap-5">
          {rooms.map((room) => {
            const own = list.filter(({ show }) => show.hall === room.id);
            return (
              <Card
                key={room.id}
                title={`${room.name}, ${weekday(day)} ${monthDay(day)}`}
              >
                {own.length ? (
                  <ul className="divide-line divide-y">
                    {own.map(({ show, title }) => {
                      const time = timeAt(show.starts.getTime());
                      return (
                        <li key={show.id}>
                          <details className="group">
                            <summary className="hover:text-glow grid cursor-pointer grid-cols-[6.5rem_1fr_auto] items-baseline gap-3 py-3">
                              <span className="font-display text-xl font-bold tabular-nums">
                                {clock(time)}
                              </span>
                              <span className="min-w-0">
                                <span className="block truncate font-medium">
                                  {title}
                                </span>
                                <span className="text-soft block text-[14px]">
                                  {[
                                    `until ${clock(timeAt(show.ends.getTime()))}`,
                                    show.language,
                                    show.format,
                                  ]
                                    .filter(Boolean)
                                    .join(", ")}
                                </span>
                              </span>
                              <span>
                                {sold.get(show.id) ? (
                                  <Badge tone="good">{sold.get(show.id)} sold</Badge>
                                ) : show.closed ? (
                                  <Badge tone="bad">Closed</Badge>
                                ) : show.sample ? (
                                  <Badge tone="warn">Sample</Badge>
                                ) : show.prices ? (
                                  <Badge>Own prices</Badge>
                                ) : null}
                              </span>
                            </summary>
                            <Form
                              action={saveTime}
                              className="bg-raised mb-4 grid gap-4 rounded-2xl p-4"
                            >
                              <input type="hidden" name="id" value={show.id} />
                              <div className="grid grid-cols-3 gap-3">
                                <Text
                                  name="time"
                                  label="Time"
                                  defaultValue={clock(time).toLowerCase()}
                                />
                                <Text
                                  name="language"
                                  label="Language"
                                  defaultValue={show.language}
                                />
                                <Text
                                  name="format"
                                  label="Format"
                                  list="formats"
                                  defaultValue={show.format}
                                />
                              </div>
                              <Switch
                                name="open"
                                label="On sale"
                                hint="Switched off, the site does not show it."
                                defaultChecked={!show.closed}
                              />
                              <OwnPrices prices={show.prices} />
                              <div className="flex flex-wrap gap-2.5">
                                <Submit>Save</Submit>
                                {sold.get(show.id) ? (
                                  <Submit
                                    quiet
                                    name="calloff"
                                    value="1"
                                    sure={`Call off ${title} at ${clock(time)}? All ${sold.get(show.id)} seats are cancelled, and everybody gets their money back.`}
                                  >
                                    Call it off
                                  </Submit>
                                ) : (
                                  <Submit
                                    quiet
                                    name="remove"
                                    value="1"
                                    sure={`Remove ${title} at ${clock(time)}?`}
                                  >
                                    Remove
                                  </Submit>
                                )}
                              </div>
                            </Form>
                          </details>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="text-soft">Nothing on this day yet.</p>
                )}
              </Card>
            );
          })}
          {!rooms.length && <Nothing>{cinema.name} has no hall yet.</Nothing>}
          {list.some(({ show }) => !show.sample) && (
            <Card
              title="The same on other days"
              text="Copies everything from this day. What does not fit is left out."
            >
              <CopyDay
                key={`${cinema.id}-${day}`}
                cinema={cinema.id}
                day={day}
                next={addDays(day, 1)}
              />
            </Card>
          )}
        </div>
        {rooms.length > 0 && choices.length > 0 && (
          <Card
            title="Add times"
            text={
              rooms.some((room) => room.sample)
                ? "The first time that you add to a hall sends its samples away."
                : undefined
            }
          >
            <AddTimes
              key={`${cinema.id}-${day}`}
              films={choices}
              halls={rooms.map(({ id, name }) => ({ id, name }))}
              day={day}
            />
          </Card>
        )}
      </div>
    </>
  );
}
