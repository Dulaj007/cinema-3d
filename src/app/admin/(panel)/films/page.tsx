import { Plus } from "lucide-react";
import { and, count, desc, eq, gte } from "drizzle-orm";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Badge, Head } from "@/admin/parts";
import { db } from "@/db";
import { films, shows } from "@/db/schema";
import { dayAt, monthDay, rightNow } from "@/lib/time";
import { requireAdmin } from "@/server/sessions";

export const metadata: Metadata = { title: "Films" };

export default async function Page() {
  await requireAdmin("manager");
  const now = rightNow();
  const database = await db();
  const [all, times] = await Promise.all([
    database.select().from(films).orderBy(desc(films.release)),
    database
      .select({ film: shows.film, n: count() })
      .from(shows)
      .where(and(gte(shows.starts, new Date(now)), eq(shows.closed, false)))
      .groupBy(shows.film),
  ]);
  const today = dayAt(now);
  const planned = new Map(times.map(({ film, n }) => [film, n]));
  return (
    <>
      <Head
        title="Films"
        side={
          <Link href="/admin/films/new" className="cta">
            <Plus className="size-5" aria-hidden /> Add a film
          </Link>
        }
      >
        A film is under Coming soon until its first day. After that it is on as long as it
        has times.
      </Head>
      <ul className="grid gap-3 md:grid-cols-2 md:gap-4">
        {all.map((film) => {
          const n = planned.get(film.slug) ?? 0;
          return (
            <li key={film.slug} className="min-w-0">
              <Link
                href={`/admin/films/${film.slug}`}
                className="bg-panel hover:bg-raised flex items-center gap-4 rounded-2xl p-3 pr-5 transition-colors"
              >
                {film.poster ? (
                  <Image
                    src={film.poster}
                    alt=""
                    width={720}
                    height={1080}
                    sizes="64px"
                    quality={60}
                    className="h-24 w-16 shrink-0 rounded-lg object-cover"
                  />
                ) : (
                  <span className="bg-raised h-24 w-16 shrink-0 rounded-lg" />
                )}
                <span className="min-w-0 flex-1">
                  <span className="font-display block truncate text-lg font-semibold">
                    {film.title}
                  </span>
                  <span className="text-soft block text-[15px]">
                    {n === 1 ? "1 time" : `${n || "No"} times`}
                  </span>
                </span>
                {film.hidden ? (
                  <Badge>Hidden</Badge>
                ) : !film.release ? (
                  <Badge tone="warn">Coming soon</Badge>
                ) : film.release > today ? (
                  <Badge tone="warn">From {monthDay(film.release, true)}</Badge>
                ) : n ? (
                  <Badge tone="good">On now</Badge>
                ) : (
                  <Badge>No times</Badge>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </>
  );
}
