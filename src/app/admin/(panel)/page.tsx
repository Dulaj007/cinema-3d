import { count, desc, eq, gte } from "drizzle-orm";
import { Badge, Card, Head, Nothing } from "@/admin/parts";
import { db } from "@/db";
import { films, history, shows } from "@/db/schema";
import { clock, dayAt, dayName, rightNow, timeAt } from "@/lib/time";
import { requireAdmin } from "@/server/sessions";
import { getSite } from "@/server/site";

export default async function Page() {
  const me = await requireAdmin("manager");
  const database = await db();
  const now = rightNow();
  const [{ state }, [film], [show], recent] = await Promise.all([
    getSite(),
    database.select({ n: count() }).from(films).where(eq(films.hidden, false)),
    database
      .select({ n: count() })
      .from(shows)
      .where(gte(shows.starts, new Date(now))),
    database.select().from(history).orderBy(desc(history.id)).limit(12),
  ]);
  return (
    <>
      <Head title={`Hello, ${me.name.split(" ")[0]}`}>
        {state.sample ? (
          <>
            <Badge tone="warn">Sample data</Badge> The site shows made-up times and sells
            sample tickets.
          </>
        ) : (
          "The site is live."
        )}
      </Head>
      <div className="grid gap-4 md:grid-cols-2 md:gap-5">
        <Card>
          <p className="text-soft">Films on the site</p>
          <p className="font-display mt-1 text-4xl font-bold">{film.n}</p>
        </Card>
        <Card>
          <p className="text-soft">Shows to come</p>
          <p className="font-display mt-1 text-4xl font-bold">{show.n}</p>
        </Card>
        <Card title="What happened" className="md:col-span-2">
          {recent.length ? (
            <ul className="divide-line divide-y">
              {recent.map(({ id, at, who, what }) => (
                <li key={id} className="flex flex-wrap justify-between gap-x-6 py-2.5">
                  <span>
                    <strong className="font-semibold">{who}</strong> {what}
                  </span>
                  <span className="text-faint text-[14px]">
                    {dayAt(at.getTime()) === dayAt(now)
                      ? "Today"
                      : dayName(dayAt(at.getTime()), dayAt(now))}
                    , {clock(timeAt(at.getTime()))}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <Nothing>Changes will be listed here.</Nothing>
          )}
        </Card>
      </div>
    </>
  );
}
