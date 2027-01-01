import "server-only";
import { randomBytes, randomUUID } from "node:crypto";
import { and, desc, eq, gt, inArray, isNull, lt } from "drizzle-orm";
import { cookies, headers } from "next/headers";
import { cache } from "react";
import { db, storage } from "@/db";
import {
  films,
  orders,
  people,
  saves,
  sessions,
  shows,
  type PersonRow,
} from "@/db/schema";
import type { Ticket } from "@/lib/tickets";
import type { Account } from "./google";
import { orderFull, ticketOf } from "./orders";
import { device, hash } from "./sessions";

const COOKIE = "cinema3d-person";
/** Tells the pages that it is worth asking the server. It says nothing about who it is. */
const SIGN = "cinema3d-in";
const DAYS = 90;

/** Signs a visitor in, for the first time or again. */
export async function startPerson({ id: google, email, name, picture }: Account) {
  const database = await db();
  const [person] = await database
    .insert(people)
    .values({ id: randomUUID(), google, email, name, picture })
    .onConflictDoUpdate({
      target: people.google,
      set: { email, name, picture, seen: new Date() },
    })
    .returning();
  await database.delete(sessions).where(lt(sessions.expires, new Date()));
  const token = randomBytes(32).toString("base64url");
  const expires = new Date(Date.now() + DAYS * 86_400_000);
  const agent = (await headers()).get("user-agent") ?? "";
  await database
    .insert(sessions)
    .values({ token: hash(token), person: person.id, device: device(agent), expires });
  const jar = await cookies();
  const secure = process.env.NODE_ENV === "production";
  jar.set(COOKIE, token, { httpOnly: true, sameSite: "lax", secure, path: "/", expires });
  jar.set(SIGN, "1", { sameSite: "lax", secure, path: "/", expires });
}

/** The visitor who is signed in on this device. */
export const currentPerson = cache(async (): Promise<PersonRow | undefined> => {
  if (storage === "memory") return undefined;
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return undefined;
  const [row] = await (
    await db()
  )
    .select({ person: people })
    .from(sessions)
    .innerJoin(people, eq(sessions.person, people.id))
    .where(and(eq(sessions.token, hash(token)), gt(sessions.expires, new Date())));
  return row?.person;
});

export async function endPerson() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token && storage !== "memory")
    await (await db()).delete(sessions).where(eq(sessions.token, hash(token)));
  jar.delete(COOKIE);
  jar.delete(SIGN);
}

/** What a phone shows about somebody. */
export interface Profile {
  person: { id: string; name: string; email: string; picture: string };
  saved: string[];
  tickets: Ticket[];
}

/**
 * Brings a phone and a profile together. Tickets that were bought without signing in move into the
 * profile, because whoever knows the address of an order owns it.
 */
export async function meet(
  phone: { orders: string[]; saved: string[] } | undefined,
): Promise<Profile | undefined> {
  const me = await currentPerson();
  if (!me) return undefined;
  const database = await db();
  if (phone?.orders.length) {
    const moved = await database
      .update(orders)
      .set({ person: me.id })
      .where(and(inArray(orders.key, phone.orders), isNull(orders.person)))
      .returning({ phone: orders.phone });
    const number = moved.find((order) => order.phone)?.phone;
    if (number && !me.phone) await keepPhone(me.id, number);
  }
  if (phone?.saved.length) {
    const known = await database
      .select({ film: films.slug })
      .from(films)
      .where(inArray(films.slug, phone.saved));
    if (known.length)
      await database
        .insert(saves)
        .values(known.map(({ film }) => ({ person: me.id, film })))
        .onConflictDoNothing();
  }
  const [saved, mine] = await Promise.all([
    database
      .select({ film: saves.film })
      .from(saves)
      .where(eq(saves.person, me.id))
      .orderBy(desc(saves.at)),
    database
      .select({ key: orders.key })
      .from(orders)
      .innerJoin(shows, eq(orders.show, shows.id))
      .where(
        and(
          eq(orders.person, me.id),
          inArray(orders.status, ["paid", "booked", "refund", "refunded"]),
        ),
      )
      .orderBy(desc(shows.starts))
      .limit(60),
  ]);
  const full = await Promise.all(mine.map(({ key }) => orderFull(key)));
  return {
    person: { id: me.id, name: me.name, email: me.email, picture: me.picture },
    saved: saved.map(({ film }) => film),
    tickets: full.flatMap((order) => (order ? ticketOf(order) : [])),
  };
}

export async function save(film: string, on: boolean): Promise<boolean> {
  const me = await currentPerson();
  if (!me) return false;
  const database = await db();
  if (!on)
    await database
      .delete(saves)
      .where(and(eq(saves.person, me.id), eq(saves.film, film)));
  else {
    const [known] = await database
      .select({ slug: films.slug })
      .from(films)
      .where(eq(films.slug, film));
    if (known)
      await database.insert(saves).values({ person: me.id, film }).onConflictDoNothing();
  }
  return true;
}

/** The number of the last booking, so that nobody types it twice. */
export const keepPhone = async (id: string, phone: string) => {
  await (await db()).update(people).set({ phone }).where(eq(people.id, id));
};

/** Everything that belongs to a profile goes. Orders stay in the books of the cinema. */
export async function forgetPerson(id: string) {
  await (await db()).delete(people).where(eq(people.id, id));
}
