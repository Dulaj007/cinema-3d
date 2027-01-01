import "server-only";
import {
  and,
  count,
  desc,
  eq,
  gte,
  ilike,
  inArray,
  lt,
  notInArray,
  or,
  sql,
} from "drizzle-orm";
import { db } from "@/db";
import { cinemas, films, halls, orders, shows } from "@/db/schema";
import { codeIn, type Status } from "@/lib/orders";
import { addDays, isDay, moment } from "@/lib/time";
import { expireAll } from "./orders";

export interface Search {
  /** Code, name, phone or email. */
  q?: string;
  status?: string;
  /** Day of the show. */
  day?: string;
  cinema?: string;
  page?: string;
}

/** Buttons above the list, and what they stand for. */
export const FILTERS: Record<string, { label: string; of: Status[] }> = {
  all: {
    label: "All",
    of: ["paid", "booked", "held", "refund", "refunded"],
  },
  paid: { label: "Paid", of: ["paid"] },
  booked: { label: "To pay at the counter", of: ["booked"] },
  refund: { label: "Pay back", of: ["refund"] },
  gone: { label: "Cancelled or not paid", of: ["expired", "cancelled"] },
};
export const PAGE = 50;

function wanted({ q = "", status = "all", day = "", cinema = "" }: Search) {
  const text = q.trim().slice(0, 100);
  const code = codeIn(text);
  const like = `%${text.replace(/[\\%_]/g, "\\$&")}%`;
  // People write 071… and we keep +9471…
  const phone = text.replace(/\D/g, "").replace(/^(?:0094|94|0)/, "");
  return and(
    text
      ? or(
          // "Kamala" could be a code as well, so the names are searched in any case.
          code ? eq(orders.id, code) : undefined,
          ilike(orders.id, like),
          ilike(orders.name, like),
          ilike(orders.email, like),
          phone.length > 3 ? ilike(orders.phone, `%${phone}%`) : undefined,
        )
      : inArray(orders.status, (FILTERS[status] ?? FILTERS.all).of),
    isDay(day)
      ? and(
          gte(shows.starts, new Date(moment(day, "00:00"))),
          lt(shows.starts, new Date(moment(addDays(day, 1), "00:00"))),
        )
      : undefined,
    cinema ? eq(halls.cinema, cinema) : undefined,
  );
}

/** Orders that fit a search, newest first. */
export async function findOrders(search: Search, most = PAGE) {
  await expireAll();
  const database = await db();
  const page = Math.max(1, Number(search.page) || 1);
  const where = wanted(search);
  const [rows, [all]] = await Promise.all([
    database
      .select({
        order: orders,
        starts: shows.starts,
        film: films.title,
        hall: halls.name,
        cinema: cinemas.short,
      })
      .from(orders)
      .innerJoin(shows, eq(orders.show, shows.id))
      .innerJoin(halls, eq(shows.hall, halls.id))
      .innerJoin(films, eq(shows.film, films.slug))
      .innerJoin(cinemas, eq(halls.cinema, cinemas.id))
      .where(where)
      .orderBy(desc(orders.created))
      .limit(most)
      .offset((page - 1) * most),
    database
      .select({
        n: count(),
        // What nobody paid or what went back is not money.
        total:
          sql<number>`sum(${orders.total}) filter (where ${notInArray(orders.status, ["expired", "cancelled", "refunded"])})`.mapWith(
            Number,
          ),
      })
      .from(orders)
      .innerJoin(shows, eq(orders.show, shows.id))
      .innerJoin(halls, eq(shows.hall, halls.id))
      .where(where),
  ]);
  return { rows, page, n: all.n, total: all.total ?? 0 };
}
