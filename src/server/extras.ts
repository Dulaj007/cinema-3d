import "server-only";
import { and, asc, count, eq, gt, inArray, isNull, ne, or } from "drizzle-orm";
import { cache } from "react";
import { db, type Db } from "@/db";
import { cinemas, foods, offers, orders, type FoodRow, type OfferRow } from "@/db/schema";
import {
  MOST_FOOD,
  against,
  codeOf,
  foodLines,
  menuOf,
  pieces,
  priced,
  type Basket,
  type Food,
  type Offer,
  type Priced,
  type Visit,
} from "@/lib/extras";
import { KEEPS } from "@/lib/orders";
import type { Line } from "@/lib/seats";
import { dayAt } from "@/lib/time";
import { getSite } from "./site";

const publicFood = ({ active: _, sort: __, sample: ___, ...food }: FoodRow): Food => food;
export const publicOffer = ({
  state: _,
  sort: __,
  sample: ___,
  most: ____,
  ...offer
}: OfferRow): Offer => offer;

/** Everything that can be ordered, in all cinemas. A cinema that sells no food has no menu. */
export const getMenu = cache(async (): Promise<Food[]> => {
  const { food, state } = await getSite();
  if (!food.on) return [];
  const { sample } = state;
  const rows = await (
    await db()
  )
    .select()
    .from(foods)
    .where(and(eq(foods.active, true), sample ? undefined : eq(foods.sample, false)))
    .orderBy(asc(foods.sort), asc(foods.name));
  return rows.map(publicFood);
});

/** Offers that count, also the ones that only some people know. */
const running = cache(async (): Promise<OfferRow[]> => {
  const {
    food,
    state: { sample },
  } = await getSite();
  const rows = await (
    await db()
  )
    .select()
    .from(offers)
    .where(and(ne(offers.state, "off"), sample ? undefined : eq(offers.sample, false)))
    .orderBy(asc(offers.sort), asc(offers.title));
  const today = dayAt(Date.now());
  return rows.filter(
    ({ last, target }) => (!last || last >= today) && (food.on || target !== "food"),
  );
});

/** What the site shows. */
export const getOffers = async () =>
  (await running()).filter(({ state }) => state === "open").map(publicOffer);

/** How often offers were used. An order that is waiting for its payment counts as well. */
export async function usesOf(
  ids: string[],
  on: Pick<Db, "select"> | undefined = undefined,
) {
  if (!ids.length) return new Map<string, number>();
  const rows = await (on ?? (await db()))
    .select({ offer: orders.offer, n: count() })
    .from(orders)
    .where(
      and(
        inArray(orders.offer, ids),
        inArray(orders.status, KEEPS),
        or(isNull(orders.until), gt(orders.until, new Date())),
      ),
    )
    .groupBy(orders.offer);
  return new Map(rows.map(({ offer, n }) => [offer, n]));
}

async function left(rows: OfferRow[]) {
  const limited = rows.filter(({ most }) => most > 0);
  const uses = await usesOf(limited.map(({ id }) => id));
  return rows.filter(({ id, most }) => !most || (uses.get(id) ?? 0) < most);
}

/** Offers that count by themselves in a cinema on a day, without a code. */
export async function offersFor({ cinema, day }: Omit<Visit, "people">) {
  const rows = (await running()).filter(
    (offer) =>
      !offer.code &&
      offer.cut !== "none" &&
      !against(offer, { cinema, day, people: Infinity }),
  );
  return left(rows);
}

/** The offer behind a code, or why it does not count. */
export async function offerBy(
  text: string,
  visit: Visit,
): Promise<{ offer: OfferRow } | { error: string }> {
  const code = codeOf(text);
  const found = code && (await running()).find((offer) => offer.code === code);
  if (!found) return { error: "We do not know this code." };
  const reason = against(found, visit);
  if (reason) return { error: reason };
  return (await left([found])).length
    ? { offer: found }
    : { error: "This offer is used up." };
}

export const offerWith = async (id: string): Promise<OfferRow | undefined> =>
  (await (await db()).select().from(offers).where(eq(offers.id, id)))[0];

export interface Extra {
  food?: Basket;
  code?: string;
}

/** What arrives as food and code, in the form that the server works with. */
export const extraOf = ({ food, code, total }: Extra & { total?: number }) => ({
  food:
    food && typeof food === "object"
      ? Object.fromEntries(
          Object.entries(food)
            .slice(0, 60)
            .map(([id, n]) => [id, Number(n)]),
        )
      : {},
  code: String(code ?? "").slice(0, 40),
  total: Number(total),
});

/** The whole bill of an order, from nothing but ids and a code. */
export async function billOf(
  tickets: Line[],
  { food = {}, code = "" }: Extra,
  visit: Visit,
  { free, seller }: { free?: boolean; seller?: boolean } = {},
): Promise<(Priced & { most: number }) | { error: string; field?: "code" | "food" }> {
  const menu = menuOf(await getMenu(), visit.cinema);
  const basket = Object.fromEntries(
    Object.entries(food).filter(([, n]) => n !== 0),
  ) as Basket;
  const known = new Set(menu.map(({ id }) => id));
  if (
    Object.values(basket).some((n) => !Number.isInteger(n) || n < 1) ||
    (!seller && pieces(basket) > MOST_FOOD)
  )
    return {
      error: `That is too much at once. ${MOST_FOOD} pieces at most.`,
      field: "food",
    };
  if (Object.keys(basket).some((id) => !known.has(id)))
    return {
      error: "Something you wanted is sold out. Please look again.",
      field: "food",
    };
  const lines = foodLines(basket, menu);
  // Guests of the cinema do not pay for their popcorn either.
  if (free)
    return { lines: lines.map((line) => ({ ...line, amount: 0 })), total: 0, most: 0 };
  const typed = code ? await offerBy(code, visit) : undefined;
  if (typed && "error" in typed) return { ...typed, field: "code" };
  const all = [...(await offersFor(visit)), ...(typed ? [typed.offer] : [])];
  const bill = priced(tickets, lines, all, visit);
  return { ...bill, most: all.find(({ id }) => id === bill.offer?.id)?.most ?? 0 };
}

/**
 * Cinemas whose box is ticked in a form of the admin panel. All of them means no limit, also for
 * the next cinema. Undefined: none is ticked.
 */
export async function cinemasIn(data: FormData): Promise<string[] | undefined> {
  const all = await (await db()).select({ id: cinemas.id }).from(cinemas);
  const ticked = all.map(({ id }) => id).filter((id) => data.has(`cinema-${id}`));
  if (all.length && !ticked.length) return undefined;
  return ticked.length === all.length ? [] : ticked;
}
