import "server-only";
import { randomBytes } from "node:crypto";
import { and, count, eq, gt, inArray, isNull, lt, ne, or, sql } from "drizzle-orm";
import { db, storage, type Db } from "@/db";
import {
  cinemas,
  films,
  halls,
  history,
  offers,
  orderSeats,
  orders,
  shows,
  type OrderRow,
} from "@/db/schema";
import { layoutOf, type Seat } from "@/hall/layout";
import { foodNames } from "@/lib/extras";
import { HOLD, KEEPS, newCode, type Method } from "@/lib/orders";
import { MAX_PARTY, bill, people, type Party } from "@/lib/seats";
import { roomFor } from "@/lib/shows";
import { rupees } from "@/lib/site";
import { clock, dayAt, monthDay, timeAt, weekday } from "@/lib/time";
import type { Ticket } from "@/lib/tickets";
import { changed } from "./changed";
import { billOf, usesOf, type Extra } from "./extras";
import { mailTicket } from "./mail";
import { payhere } from "./payhere";
import { getShow } from "./programme";
import { getSite } from "./site";
import { soldCounts } from "./sold";

const MINUTE = 60_000;
/** The counter still sells while the trailers are on. */
export const LATE = 45 * MINUTE;

/** A transaction can do what the database can. */
type On = Pick<Db, "select" | "insert" | "update" | "delete">;

/** What somebody can choose at the end of a booking on the site. */
export type Way = "payhere" | "counter" | "test" | "phone";

/**
 * Ways to pay. Real money is only taken when the samples are off. Until then there is a test page,
 * or the test system of PayHere. "phone" is for a site without a database: the ticket is made on
 * the phone, and says that it is a sample.
 */
export async function waysToPay(): Promise<Way[]> {
  if (storage === "memory" && !process.env.VITEST) return ["phone"];
  const { sales, state } = await getSite();
  const gate = payhere();
  const online =
    gate === "sandbox" || (gate === "live" && !state.sample)
      ? "payhere"
      : state.sample
        ? "test"
        : undefined;
  return [...(online ? [online] : []), ...(sales.counter ? ["counter"] : [])] as Way[];
}

/** Frees the seats of everybody who did not pay in time. */
async function expire(on: On, show?: string) {
  const late = await on
    .update(orders)
    .set({ status: "expired" })
    .where(
      and(
        show ? eq(orders.show, show) : undefined,
        inArray(orders.status, ["held", "booked"]),
        lt(orders.until, new Date()),
      ),
    )
    .returning({ id: orders.id });
  if (late.length)
    await on.delete(orderSeats).where(
      inArray(
        orderSeats.order,
        late.map(({ id }) => id),
      ),
    );
}

/** The same for all shows, before somebody reads a list of orders. */
export const expireAll = async () => expire(await db());

export interface Wish extends Extra {
  show: string;
  seats: string[];
  party: Party;
  name: string;
  phone: string;
  email: string;
  method: Method;
  /** What the visitor has seen as the price. Nobody pays more than that. */
  total?: number;
  /** An order from the same phone that is not wanted any more. */
  before?: string;
  /** Name of the admin who sells it at the counter. */
  seller?: string;
  /** Whose profile it goes to. */
  person?: string;
}

export type Held =
  | { order: OrderRow }
  | {
      error: string;
      /** Seats that somebody else has. */
      gone?: string[];
      /** The mistake is about the food, the code or the price. */
      field?: "code" | "food" | "total";
    };

/** The seats somebody wants, or why they cannot have them. */
function seatsFor(wish: Wish, all: ReadonlyMap<string, Seat>): Seat[] | string {
  const ids = new Set(wish.seats);
  const seats = [...ids].flatMap((id) => all.get(id) ?? []);
  const { adults, children } = wish.party;
  const wrong = "These seats do not fit together. Please choose them again.";
  if (!seats.length || seats.length !== wish.seats.length) return wrong;
  if (![adults, children].every((n) => Number.isInteger(n) && n >= 0)) return wrong;
  const size = people(wish.party);
  // The counter sells to whole schools.
  if (size < 1 || (!wish.seller && (size > MAX_PARTY || adults < 1))) return wrong;
  const boxes = seats.filter((seat) => seat.box);
  if (!boxes.length) return seats.length === size ? seats : wrong;
  // A box is sold as a whole, and never together with single seats.
  const whole = boxes.every((seat) =>
    boxes.some((other) => other !== seat && other.box === seat.box),
  );
  return whole &&
    boxes.length === seats.length &&
    Math.ceil(size / 2) * 2 === seats.length
    ? seats
    : wrong;
}

/** Keeps seats for somebody. Nobody else can get them after this. */
export async function hold(wish: Wish): Promise<Held> {
  const [found, { sales, state }] = await Promise.all([getShow(wish.show), getSite()]);
  if (!found || found.closed) return { error: "This show is not on sale any more." };
  const { show, hall, prices, starts, crowd } = found;
  const now = Date.now();
  if (now >= starts + (wish.seller ? LATE : 0))
    return { error: "This show has started." };
  const seats = seatsFor(wish, layoutOf(hall.plan).byId);
  if (typeof seats === "string") return { error: seats };
  const ids = seats.map((seat) => seat.id).sort();
  const invented = ids.filter((id) => crowd.has(id));
  if (invented.length) return { error: "Somebody was faster.", gone: invented };

  const priced = await billOf(
    bill(seats, wish.party, prices).lines,
    wish,
    { cinema: show.cinema, day: show.day, people: people(wish.party) },
    { free: wish.method === "free", seller: Boolean(wish.seller) },
  );
  if ("error" in priced) return priced;
  const { lines, total, offer } = priced;
  if (wish.total !== undefined && wish.total !== total && wish.method !== "free")
    return {
      error: `The price has changed to ${rupees(total)}. Please look again.`,
      field: "total",
    };
  const release = starts - sales.release * MINUTE;
  const counter = wish.method === "counter";
  if (counter && now >= release - 5 * MINUTE)
    return {
      error: `It is too late to reserve. Please pay online, or buy your tickets at the counter.`,
    };
  // An offer can take off everything. There is nothing to pay then.
  const method = total ? wish.method : "free";
  const sold = !["payhere", "test", "counter"].includes(method);
  const order: typeof orders.$inferInsert = {
    id: newCode(),
    key: randomBytes(18).toString("base64url"),
    show: show.id,
    status: sold ? "paid" : counter ? "booked" : "held",
    method,
    offer: offer?.id,
    test: wish.method === "test" || state.sample || payhere() === "sandbox",
    seats: ids,
    party: wish.party,
    lines,
    total,
    name: wish.name,
    phone: wish.phone,
    email: wish.email,
    until: sold ? null : new Date(counter ? release : now + HOLD * MINUTE),
    paid: sold ? new Date(now) : null,
    seller: wish.seller ?? "",
    person: wish.person,
  };
  const database = await db();
  const made = await database
    .transaction(async (tx) => {
      await expire(tx, show.id);
      if (wish.before) await drop(tx, wish.before);
      if (offer && priced.most) {
        // One after the other, so that the last one is not given away twice.
        await tx.select().from(offers).where(eq(offers.id, offer.id)).for("update");
        const used = (await usesOf([offer.id], tx)).get(offer.id) ?? 0;
        if (used >= priced.most) throw new UsedUp();
      }
      const [row] = await tx.insert(orders).values(order).returning();
      // In a fixed order, so that two people who want the same seats never wait for each other.
      const got = await tx
        .insert(orderSeats)
        .values(ids.map((seat) => ({ show: show.id, seat, order: row.id })))
        .onConflictDoNothing()
        .returning({ seat: orderSeats.seat });
      if (got.length < ids.length) {
        const mine = new Set(got.map(({ seat }) => seat));
        throw new Taken(ids.filter((id) => !mine.has(id)));
      }
      return row;
    })
    .catch((error: unknown) => {
      if (error instanceof Taken || error instanceof UsedUp) return error;
      throw error;
    });
  if (made instanceof Taken)
    return { error: "Somebody was faster. Please choose again.", gone: made.seats };
  if (made instanceof UsedUp)
    return { error: "Somebody else got the last one of this offer.", field: "code" };
  if (made.status !== "held") await arrived(made);
  return { order: made };
}

class Taken extends Error {
  constructor(readonly seats: string[]) {
    super("taken");
  }
}
class UsedUp extends Error {}

/** Gives up an order that is not paid, and says what it was. */
async function drop(on: On, key: string) {
  const [gone] = await on
    .update(orders)
    .set({ status: "cancelled", until: null })
    .where(and(eq(orders.key, key), eq(orders.status, "held")))
    .returning({
      id: orders.id,
      seats: orders.seats,
      party: orders.party,
      lines: orders.lines,
      offer: orders.offer,
    });
  if (gone) await on.delete(orderSeats).where(eq(orderSeats.order, gone.id));
  return gone;
}

/** Somebody went back from the payment and wants other seats. */
export const letGo = async (key: string) => drop(await db(), key);

/** After every sale: the ticket by email, and "few seats left" on the pages when it is true. */
async function arrived(order: OrderRow) {
  const [full, sold] = await Promise.all([
    orderFull(order.key),
    soldCounts([order.show]),
  ]);
  if (!full) return;
  const seats = layoutOf(full.hall.plan).seats.length;
  const left = seats - (sold.get(order.show) ?? 0);
  if (roomFor(left, seats) !== roomFor(left + order.seats.length, seats)) changed();
  if (order.email) await mailTicket(full);
}

/**
 * The money is here. The seats may be gone when somebody took longer than they had: if nobody else
 * has them they are taken back, and if not, the money has to be paid back.
 */
export async function markPaid(
  id: string,
  method: Method,
  payment = "",
): Promise<OrderRow | undefined> {
  const { row, fresh } = await (
    await db()
  ).transaction(async (tx) => {
    const [order] = await tx.select().from(orders).where(eq(orders.id, id)).for("update");
    if (!order) return { row: undefined, fresh: false };
    if (["paid", "refund", "refunded"].includes(order.status)) {
      if (payment && order.payment !== payment) {
        const note = `Paid twice, second payment ${payment}. Please pay one back.`;
        await tx
          .update(orders)
          .set({ note: [order.note, note].filter(Boolean).join("\n") })
          .where(eq(orders.id, id));
      }
      return { row: order, fresh: false };
    }
    if (!KEEPS.includes(order.status) || (order.until && order.until < new Date())) {
      await expire(tx, order.show);
      await tx
        .insert(orderSeats)
        .values(order.seats.map((seat) => ({ show: order.show, seat, order: id })))
        .onConflictDoNothing();
    }
    const [{ n }] = await tx
      .select({ n: count() })
      .from(orderSeats)
      .where(eq(orderSeats.order, id));
    const kept = n === order.seats.length;
    if (!kept) await tx.delete(orderSeats).where(eq(orderSeats.order, id));
    const [row] = await tx
      .update(orders)
      .set({
        // Nobody gets money back for a test.
        status: kept ? "paid" : order.test ? "cancelled" : "refund",
        method,
        payment,
        paid: new Date(),
        until: null,
        ...(!kept && {
          note: "Paid after the time was over, and somebody else has the seats.",
        }),
      })
      .where(eq(orders.id, id))
      .returning();
    return { row, fresh: true };
  });
  if (row && fresh) {
    if (row.status === "paid") await arrived(row);
    else
      await record(
        "PayHere",
        `has money for ${id}, but the seats are gone. Pay it back.`,
      );
  }
  return row;
}

/** Not decided yet, for example a bank transfer: keep the seats a little longer. */
export async function wait(id: string) {
  await (
    await db()
  )
    .update(orders)
    .set({
      until: sql`greatest(${orders.until}, ${new Date(Date.now() + 30 * MINUTE).toISOString()}::timestamptz)`,
    })
    .where(and(eq(orders.id, id), eq(orders.status, "held")));
}

/** Somebody has picked up their food, or has not after all. */
export const serve = async (id: string, done: boolean) => {
  await (
    await db()
  )
    .update(orders)
    .set({ served: done ? new Date() : null })
    .where(and(eq(orders.id, id), inArray(orders.status, KEEPS)));
};

/** Cancels an order and frees its seats. `returned`: the money is with the customer already. */
export async function cancel(
  id: string,
  reason = "",
  returned = false,
): Promise<OrderRow | undefined> {
  return (await db()).transaction(async (tx) => {
    const [order] = await tx.select().from(orders).where(eq(orders.id, id)).for("update");
    if (!order || !KEEPS.includes(order.status)) return order;
    await tx.delete(orderSeats).where(eq(orderSeats.order, id));
    const [row] = await tx
      .update(orders)
      .set({
        status:
          order.status === "paid" && order.total > 0 && !order.test
            ? returned
              ? "refunded"
              : "refund"
            : "cancelled",
        until: null,
        note: [order.note, reason].filter(Boolean).join("\n"),
      })
      .where(eq(orders.id, id))
      .returning();
    return row;
  });
}

/** Orders of a show that somebody will come with. */
export const ordersOf = async (show: string) =>
  (await db())
    .select({ id: orders.id, seats: orders.seats, email: orders.email })
    .from(orders)
    .where(
      and(
        eq(orders.show, show),
        inArray(orders.status, KEEPS),
        or(isNull(orders.until), gt(orders.until, new Date())),
      ),
    );

/** Emails for many orders, a few at a time. Says how many have arrived at the mail service. */
export async function mailAll(ids: string[], moved = false): Promise<number> {
  let sent = 0;
  for (let i = 0; i < ids.length; i += 5)
    sent += (
      await Promise.all(
        ids.slice(i, i + 5).map(async (id) => {
          const full = await orderFull(id, "id");
          return full ? mailTicket(full, moved) : false;
        }),
      )
    ).filter(Boolean).length;
  return sent;
}

/** A show starts at another time: reserved seats are kept longer or shorter as well. */
export async function movedBy(show: string, by: number) {
  await (
    await db()
  )
    .update(orders)
    .set({
      until: sql`${orders.until} + ${`${Math.round(by / 1000)} seconds`}::interval`,
    })
    .where(and(eq(orders.show, show), eq(orders.status, "booked")));
}

/** Takes the names out of old orders, as the privacy page says. The sums stay for the books. */
export async function forgetOld() {
  const before = new Date(Date.now() - 2 * 365 * 24 * 60 * MINUTE);
  await (
    await db()
  )
    .update(orders)
    .set({ name: "", phone: "", email: "", note: "" })
    .where(
      and(
        lt(orders.created, before),
        or(ne(orders.name, ""), ne(orders.phone, ""), ne(orders.email, "")),
      ),
    );
}

export const record = async (who: string, what: string) => {
  await (await db()).insert(history).values({ who, what });
};

/** An order with everything that is on its ticket. */
export async function orderFull(key: string, by: "key" | "id" = "key") {
  const [row] = await (
    await db()
  )
    .select({ order: orders, show: shows, hall: halls, film: films, cinema: cinemas })
    .from(orders)
    .innerJoin(shows, eq(orders.show, shows.id))
    .innerJoin(halls, eq(shows.hall, halls.id))
    .innerJoin(films, eq(shows.film, films.slug))
    .innerJoin(cinemas, eq(halls.cinema, cinemas.id))
    .where(eq(by === "key" ? orders.key : orders.id, key));
  if (!row) return undefined;
  const { until, status } = row.order;
  // Nobody has freed the seats yet, but the time is over.
  if (until && until < new Date() && (status === "held" || status === "booked"))
    row.order.status = "expired";
  return row;
}

export type FullOrder = NonNullable<Awaited<ReturnType<typeof orderFull>>>;

/** The ticket of an order, as it is kept on a phone. */
export function ticketOf({ order, show, hall, film, cinema }: FullOrder): Ticket {
  const starts = show.starts.getTime();
  return {
    code: order.id,
    order: order.key,
    show: show.id,
    film: {
      slug: film.slug,
      title: film.title,
      wide: film.wide,
      accent: film.accent,
      focus: film.focus,
    },
    cinema: {
      name: cinema.name,
      short: cinema.short,
      address: cinema.address.split("\n").filter(Boolean),
      directions: cinema.directions,
      lat: cinema.lat,
      lng: cinema.lng,
    },
    hall: hall.name,
    plan: hall.plan,
    day: dayAt(starts),
    time: timeAt(starts),
    ends: timeAt(show.ends.getTime()),
    language: show.language,
    seats: order.seats,
    party: order.party,
    total: order.total,
    food: foodNames(order.lines) || undefined,
    served: order.served ? true : undefined,
    name: order.name,
    sample: order.test,
    ...(order.status === "booked" && {
      due: order.total,
      until: order.until?.getTime(),
    }),
    ...(!["paid", "booked"].includes(order.status) && { gone: true }),
  };
}

/** "Fri 8 January, 7:30 PM", for emails and lists. */
export function whenOf(starts: Date) {
  const day = dayAt(starts.getTime());
  return `${weekday(day, true)} ${monthDay(day)}, ${clock(timeAt(starts.getTime()))}`;
}
