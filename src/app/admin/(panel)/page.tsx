import { count, desc, eq, gte } from "drizzle-orm";
import Link from "next/link";
import { Badge, Card, Head, Nothing } from "@/admin/parts";
import { db } from "@/db";
import { films, history, shows } from "@/db/schema";
import { rupees } from "@/lib/site";
import { clock, dayAt, dayName, rightNow, timeAt } from "@/lib/time";
import { today } from "@/server/door";
import { requireAdmin } from "@/server/sessions";
import { getSite } from "@/server/site";

export default async function Page() {
  const me = await requireAdmin("manager");
  const database = await db();
  const now = rightNow();
  const { state } = await getSite();
  const [[film], [show], recent, money] = await Promise.all([
    database.select({ n: count() }).from(films).where(eq(films.hidden, false)),
    database
      .select({ n: count() })
      .from(shows)
      .where(gte(shows.starts, new Date(now))),
    database.select().from(history).orderBy(desc(history.id)).limit(12),
    today(state.sample),
  ]);
  const { paid, back, booked } = money;
  const figures = [
    {
      label: "Sold today",
      value: rupees(paid.money ?? 0),
      more: `${paid.seats} seats in ${paid.orders} ${paid.orders === 1 ? "order" : "orders"}`,
      href: "/admin/orders?status=paid",
    },
    back.n
      ? {
          label: "To pay back",
          value: rupees(back.money ?? 0),
          more: back.n === 1 ? "1 order" : `${back.n} orders`,
          href: "/admin/orders?status=refund",
        }
      : {
          label: "Reserved, not paid yet",
          value: String(booked),
          more: booked === 1 ? "order" : "orders",
          href: "/admin/orders?status=booked",
        },
    {
      label: "Shows to come",
      value: String(show.n),
      more: "",
      href: "/admin/times",
    },
    { label: "Films on the site", value: String(film.n), more: "", href: "/admin/films" },
  ];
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
        {figures.map(({ label, value, more, href }) => (
          <Link
            key={label}
            href={href}
            className="bg-panel hover:bg-raised rounded-2xl p-5 transition-colors md:rounded-3xl md:p-7"
          >
            <p className="text-soft">{label}</p>
            <p className="font-display mt-1 text-4xl font-bold">{value}</p>
            {more && <p className="text-soft mt-1 text-[15px]">{more}</p>}
          </Link>
        ))}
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
