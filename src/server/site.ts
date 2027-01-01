import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { cache } from "react";
import { db } from "@/db";
import { cinemas, halls, settings } from "@/db/schema";
import { layoutOf } from "@/hall/layout";
import type { Cinema } from "@/lib/cinema";
import { complete, type Site } from "@/lib/site";
import { changed } from "./changed";

/** Name, texts and rules of the site. Asked once for every page. */
export const getSite = cache(async (): Promise<Site> => {
  const rows = await (await db()).select().from(settings);
  return complete(Object.fromEntries(rows.map(({ key, value }) => [key, value])));
});

/** Changes one part of it, from the admin panel. */
export async function keep<Part extends keyof Site>(part: Part, value: Site[Part]) {
  await (
    await db()
  )
    .insert(settings)
    .values({ key: part, value })
    .onConflictDoUpdate({ target: settings.key, set: { value } });
  changed();
}

/** Cinemas that visitors can choose, each with its halls. */
export const getCinemas = cache(async (): Promise<Cinema[]> => {
  const [database, { state }] = await Promise.all([db(), getSite()]);
  const [places, rooms] = await Promise.all([
    database
      .select()
      .from(cinemas)
      .where(
        and(
          eq(cinemas.active, true),
          state.sample ? undefined : eq(cinemas.sample, false),
        ),
      )
      .orderBy(asc(cinemas.sort), asc(cinemas.name)),
    database
      .select()
      .from(halls)
      .where(eq(halls.active, true))
      .orderBy(asc(halls.sort), asc(halls.name)),
  ]);
  return places.map(({ active: _, sort: __, address, ...place }) => ({
    ...place,
    address: address.split("\n").filter(Boolean),
    halls: rooms
      .filter((room) => room.cinema === place.id)
      .map(({ id, name, plan }) => ({
        id,
        name,
        plan,
        seats: layoutOf(plan).seats.length,
      })),
  }));
});
