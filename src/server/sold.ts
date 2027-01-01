import "server-only";
import { and, count, eq, gt, inArray, isNull, or } from "drizzle-orm";
import { db } from "@/db";
import { orderSeats, orders } from "@/db/schema";

/** Seats that are gone for a show. */
export async function soldSeats(show: string): Promise<string[]> {
  const rows = await (
    await db()
  )
    .select({ seat: orderSeats.seat })
    .from(orderSeats)
    .innerJoin(orders, eq(orderSeats.order, orders.id))
    .where(
      and(
        eq(orderSeats.show, show),
        or(isNull(orders.until), gt(orders.until, new Date())),
      ),
    );
  return rows.map(({ seat }) => seat);
}

/** How many seats are gone, for many shows at once. */
export async function soldCounts(ids: string[]): Promise<Map<string, number>> {
  if (!ids.length) return new Map();
  const rows = await (
    await db()
  )
    .select({ show: orderSeats.show, n: count() })
    .from(orderSeats)
    .innerJoin(orders, eq(orderSeats.order, orders.id))
    .where(
      and(
        inArray(orderSeats.show, ids),
        or(isNull(orders.until), gt(orders.until, new Date())),
      ),
    )
    .groupBy(orderSeats.show);
  return new Map(rows.map(({ show, n }) => [show, n]));
}
