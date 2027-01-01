import { Plus } from "lucide-react";
import { asc } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { Badge, Head, Nothing } from "@/admin/parts";
import { db } from "@/db";
import { cinemas, halls } from "@/db/schema";
import { layoutOf } from "@/hall/layout";
import { requireAdmin } from "@/server/sessions";

export const metadata: Metadata = { title: "Cinemas" };

export default async function Page() {
  await requireAdmin();
  const database = await db();
  const [places, rooms] = await Promise.all([
    database.select().from(cinemas).orderBy(asc(cinemas.sort), asc(cinemas.name)),
    database.select().from(halls).orderBy(asc(halls.sort), asc(halls.name)),
  ]);
  return (
    <>
      <Head
        title="Cinemas"
        side={
          <Link href="/admin/cinemas/new" className="cta">
            <Plus className="size-5" aria-hidden /> Add a cinema
          </Link>
        }
      >
        With more than one, visitors choose theirs at the top of the site.
      </Head>
      <ul className="grid gap-3 md:grid-cols-2 md:gap-4">
        {places.map((place) => {
          const own = rooms.filter((room) => room.cinema === place.id);
          const seats = own.reduce(
            (sum, room) => sum + layoutOf(room.plan).seats.length,
            0,
          );
          return (
            <li key={place.id} className="min-w-0">
              <Link
                href={`/admin/cinemas/${place.id}`}
                className="bg-panel hover:bg-raised flex h-full items-start justify-between gap-4 rounded-2xl p-5 transition-colors"
              >
                <span className="min-w-0">
                  <span className="font-display block truncate text-xl font-semibold">
                    {place.name}
                  </span>
                  <span className="text-soft block text-[15px]">
                    {place.town}, {own.length === 1 ? "1 hall" : `${own.length} halls`}
                    {seats > 0 && `, ${seats} seats`}
                  </span>
                </span>
                {place.sample ? (
                  <Badge tone="warn">Sample</Badge>
                ) : place.active ? (
                  <Badge tone="good">Visible</Badge>
                ) : (
                  <Badge>Hidden</Badge>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
      {!places.length && <Nothing>No cinema yet. Add the first one.</Nothing>}
    </>
  );
}
