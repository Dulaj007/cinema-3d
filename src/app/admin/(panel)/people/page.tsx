import { and, count, desc, eq, ilike, or, sql } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { Do } from "@/admin/form";
import { Head, Nothing } from "@/admin/parts";
import { db } from "@/db";
import { orders, people, saves } from "@/db/schema";
import { rupees } from "@/lib/site";
import { dayAt, monthDay } from "@/lib/time";
import { hasGoogle } from "@/server/google";
import { requireAdmin } from "@/server/sessions";
import { removePerson } from "./actions";

export const metadata: Metadata = { title: "Visitors" };

const MOST = 100;
const date = (at: Date) => monthDay(dayAt(at.getTime()), true);

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const me = await requireAdmin("manager");
  const q = ((await searchParams).q ?? "").trim().slice(0, 100);
  const like = `%${q.replace(/[\\%_]/g, "\\$&")}%`;
  const database = await db();
  const [rows, [all]] = await Promise.all([
    database
      .select({
        person: people,
        bought: count(orders.id),
        spent: sql<number>`coalesce(sum(${orders.total}), 0)`.mapWith(Number),
        saved: database.$count(saves, eq(saves.person, people.id)),
      })
      .from(people)
      .leftJoin(orders, and(eq(orders.person, people.id), eq(orders.status, "paid")))
      .where(q ? or(ilike(people.name, like), ilike(people.email, like)) : undefined)
      .groupBy(people.id)
      .orderBy(desc(people.seen))
      .limit(MOST),
    database.select({ n: count() }).from(people),
  ]);
  return (
    <>
      <Head title="Visitors">
        {all.n
          ? `${all.n} ${all.n === 1 ? "person has" : "people have"} a profile. Everybody else books without one.`
          : hasGoogle()
            ? "Nobody has made a profile yet."
            : "People can make a profile as soon as Google is connected. See Connections."}
      </Head>
      {all.n > 0 && (
        <form className="mb-5 flex gap-2.5">
          <input
            name="q"
            type="search"
            defaultValue={q}
            aria-label="Name or email"
            placeholder="Name or email"
            className="border-strong bg-panel h-12 min-w-0 flex-1 rounded-xl border px-3.5 text-[16px]"
          />
          <button type="submit" className="ghost">
            Find
          </button>
        </form>
      )}
      {rows.length ? (
        <ul className="bg-panel divide-line divide-y rounded-2xl">
          {rows.map(({ person, bought, spent, saved }) => (
            <li
              key={person.id}
              className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 px-5 py-4"
            >
              <div className="min-w-0">
                <p className="font-semibold">{person.name}</p>
                <p className="text-soft truncate text-[15px]">
                  {[person.email, person.phone].filter(Boolean).join(", ")}
                </p>
                <p className="text-faint text-[14px]">
                  Since {date(person.created)}, {saved} saved for later
                </p>
              </div>
              <div className="flex items-center gap-4">
                <Link
                  href={`/admin/orders?q=${encodeURIComponent(person.phone || person.email)}`}
                  className="hover:text-glow text-right tabular-nums"
                >
                  {rupees(spent)}
                  <span className="text-soft block text-[14px]">
                    {bought === 1 ? "1 paid order" : `${bought} paid orders`}
                  </span>
                </Link>
                {me.role === "owner" && (
                  <Do
                    action={removePerson}
                    values={{ id: person.id }}
                    sure={`Delete the profile of ${person.name}? Their tickets stay valid.`}
                  >
                    Delete
                  </Do>
                )}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <Nothing>{q ? "Nobody fits." : "Profiles will be listed here."}</Nothing>
      )}
    </>
  );
}
