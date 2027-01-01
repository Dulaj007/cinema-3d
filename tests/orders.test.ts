import { createHash } from "node:crypto";
import { eq } from "drizzle-orm";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: () => {} }));

import { POST } from "@/app/api/payhere/route";
import { db } from "@/db";
import {
  films,
  foods,
  halls,
  offers,
  orderSeats,
  orders,
  settings,
  shows,
} from "@/db/schema";
import { MEASURED } from "@/hall/layout";
import type { Basket } from "@/lib/extras";
import { codeIn, newCode } from "@/lib/orders";
import { isMobile, plainPhone } from "@/lib/phone";
import { dayAt, moment } from "@/lib/time";
import { check, foodOf, showsOf, today, undo } from "@/server/door";
import { findOrders } from "@/server/order-list";
import * as server from "@/server/orders";
import { checkout } from "@/server/payhere";
import { getShow } from "@/server/programme";
import { soldAhead } from "@/server/sold";

const PRICES = { adult: 800, child: 400, box: 1800 };
const SHOW = "test-hall-tonight";
let cinema: string;
let film: string;

/** A show of today that is over at the end of the day, whatever time the test runs. */
const starts = Date.now() + 3 * 3_600_000;

const wish = (seats: string[], more: Partial<server.Wish> = {}): server.Wish => ({
  show: SHOW,
  seats,
  party: { adults: seats.length, children: 0 },
  name: "Nimal Perera",
  phone: "+94712345678",
  email: "nimal@example.com",
  method: "payhere",
  ...more,
});
const order = async (...args: Parameters<typeof wish>) => {
  const answer = await server.hold(wish(...args));
  if ("error" in answer) throw new Error(answer.error);
  return answer.order;
};
const now = async (id: string) =>
  (await (await db()).select().from(orders).where(eq(orders.id, id)))[0];
const late = async (id: string) =>
  (await db())
    .update(orders)
    .set({ until: new Date(Date.now() - 1000) })
    .where(eq(orders.id, id));
const real = async (sample: boolean) =>
  (await db())
    .insert(settings)
    .values({ key: "state", value: { sample } })
    .onConflictDoUpdate({ target: settings.key, set: { value: { sample } } });

beforeAll(async () => {
  const database = await db();
  [{ slug: film }] = await database.select({ slug: films.slug }).from(films).limit(1);
  const [hall] = await database.select().from(halls).limit(1);
  cinema = hall.cinema;
  await database.insert(halls).values({
    ...hall,
    id: "test-hall",
    name: "Test",
    plan: MEASURED.plan,
    prices: PRICES,
  });
  await database.insert(shows).values({
    id: SHOW,
    hall: "test-hall",
    film,
    starts: new Date(starts),
    ends: new Date(starts + 7_200_000),
  });
  await real(false);
});
beforeEach(async () => {
  await (await db()).delete(orders);
});

describe("seats on the server", () => {
  it("are kept for one person only, also when two ask in the same moment", async () => {
    const answers = await Promise.all([
      server.hold(wish(["F5", "F6"])),
      server.hold(wish(["F6", "F7"])),
      server.hold(wish(["F4", "F5"])),
    ]);
    const got = answers.filter((answer) => "order" in answer);
    expect(got.length).toBeGreaterThanOrEqual(1);
    const seats = (await (await db()).select().from(orderSeats)).map(({ seat }) => seat);
    expect(new Set(seats).size).toBe(seats.length);
    expect(seats).toHaveLength(got.length * 2);
    for (const answer of answers)
      if ("error" in answer) expect(answer.gone?.length).toBeGreaterThan(0);
  });

  it("cost what the hall says, whatever the browser says", async () => {
    const { total, lines } = await order(["F5", "F6", "F7"], {
      party: { adults: 2, children: 1 },
    });
    expect(total).toBe(2000);
    expect(lines.map(({ amount }) => amount)).toEqual([1600, 400]);
  });

  it("have to exist, and as many as there are people", async () => {
    for (const bad of [
      wish([]),
      wish(["F5", "F5"]),
      wish(["Z99"]),
      wish(["F5", "F6"], { party: { adults: 1, children: 0 } }),
      wish(["F5"], { party: { adults: 0, children: 1 } }),
      wish(["F5"], { party: { adults: 1.5, children: -0.5 } }),
      wish(["F5"], { party: { adults: NaN, children: 1 } }),
      wish(["F5"], { show: "no-such-show" }),
    ])
      expect(await server.hold(bad)).toHaveProperty("error");
    expect(await (await db()).select().from(orders)).toHaveLength(0);
  });

  it("sells a couple box as a whole", async () => {
    const box = MEASURED.seats.filter((seat) => seat.box).slice(0, 2);
    const ids = box.map(({ id }) => id);
    expect(await server.hold(wish(ids.slice(0, 1)))).toHaveProperty("error");
    expect((await order(ids)).total).toBe(PRICES.box);
  });

  it("are free again when nobody pays in time", async () => {
    const first = await order(["F5", "F6"]);
    expect((await getShow(SHOW))?.taken.sort()).toEqual(["F5", "F6"]);
    expect(await server.hold(wish(["F5"]))).toMatchObject({ gone: ["F5"] });
    await late(first.id);
    expect((await getShow(SHOW))?.taken).toEqual([]);
    await order(["F5"]);
    expect((await now(first.id)).status).toBe("expired");
  });

  it("are given up when somebody goes back and chooses others", async () => {
    const first = await order(["F5", "F6"]);
    const second = await order(["F6", "F7"], { before: first.key });
    expect((await now(first.id)).status).toBe("cancelled");
    expect(second.seats).toEqual(["F6", "F7"]);
    // What is paid cannot be given up that way.
    await server.markPaid(second.id, "payhere", "1");
    await server.letGo(second.key);
    expect((await now(second.id)).status).toBe("paid");
  });

  it("can only be reserved while there is time to come and pay", async () => {
    const kept = await order(["F5"], { method: "counter" });
    expect(kept.status).toBe("booked");
    expect(kept.until?.getTime()).toBe(starts - 30 * 60_000);
    const database = await db();
    const soon = new Date(Date.now() + 20 * 60_000);
    await database.update(shows).set({ starts: soon }).where(eq(shows.id, SHOW));
    expect(await server.hold(wish(["F6"], { method: "counter" }))).toHaveProperty(
      "error",
    );
    expect(await server.hold(wish(["F6"]))).toHaveProperty("order");
    const began = new Date(Date.now() - 60_000);
    await database.update(shows).set({ starts: began }).where(eq(shows.id, SHOW));
    expect(await server.hold(wish(["F7"]))).toHaveProperty("error");
    expect(
      await server.hold(wish(["F7"], { method: "cash", seller: "Kumari" })),
    ).toHaveProperty("order.status", "paid");
    await database
      .update(shows)
      .set({ starts: new Date(starts) })
      .where(eq(shows.id, SHOW));
  });
});

describe("money", () => {
  it("that comes late is paid back when the seats are gone", async () => {
    const [slow, lucky] = [await order(["F5"]), await order(["G5"])];
    await late(slow.id);
    await late(lucky.id);
    await order(["F5"]);
    expect((await server.markPaid(slow.id, "payhere", "1"))?.status).toBe("refund");
    // Nobody has taken this one in the meantime.
    expect((await server.markPaid(lucky.id, "payhere", "2"))?.status).toBe("paid");
    expect((await getShow(SHOW))?.taken.sort()).toEqual(["F5", "G5"]);
  });

  it("goes back when a paid order is cancelled, and not when nothing was paid", async () => {
    const [paid, kept] = [
      await order(["F5"]),
      await order(["G5"], { method: "counter" }),
    ];
    await server.markPaid(paid.id, "payhere", "1");
    expect((await server.cancel(paid.id))?.status).toBe("refund");
    expect((await server.cancel(kept.id))?.status).toBe("cancelled");
    expect((await getShow(SHOW))?.taken).toEqual([]);
    expect((await today(false)).back).toEqual({ n: 1, money: 800 });
  });

  it("is noted when somebody pays twice", async () => {
    const { id } = await order(["F5"]);
    await server.markPaid(id, "payhere", "1");
    await server.markPaid(id, "payhere", "1");
    expect((await now(id)).note).toBe("");
    await server.markPaid(id, "payhere", "2");
    expect((await now(id)).note).toContain("second payment 2");
  });
});

describe("PayHere", () => {
  const md5 = (text: string) =>
    createHash("md5").update(text).digest("hex").toUpperCase();
  beforeAll(() => {
    vi.stubEnv("PAYHERE_MERCHANT_ID", "1211149");
    vi.stubEnv("PAYHERE_MERCHANT_SECRET", "secret");
    return () => vi.unstubAllEnvs();
  });
  const tell = (id: string, amount: string, code: string, more = {}) => {
    const body = new FormData();
    for (const [key, value] of Object.entries({
      merchant_id: "1211149",
      order_id: id,
      payment_id: "320025",
      payhere_amount: amount,
      payhere_currency: "LKR",
      status_code: code,
      md5sig: md5(`1211149${id}${amount}LKR${code}${md5("secret")}`),
      ...more,
    }))
      body.set(key, value);
    return POST(new Request("http://localhost/api/payhere", { method: "POST", body }));
  };

  it("gets a signed form without signs that it cannot read", async () => {
    const row = await order(["F5"], { name: "නිමල් 🎬 Perera" });
    const { action, fields } = checkout(row, "Obsession 🍿", "Kegalle");
    expect(action).toBe("https://www.payhere.lk/pay/checkout");
    expect(fields.amount).toBe("800.00");
    expect(fields.hash).toBe(md5(`1211149${row.id}800.00LKR${md5("secret")}`));
    expect(fields.first_name).toBe("නිමල්");
    expect(fields.items).toBe("Obsession , 1 tickets");
  });

  it("is believed when it has signed the message, and the sum is right", async () => {
    const { id } = await order(["F5"]);
    expect((await tell(id, "800.00", "2", { md5sig: "0".repeat(32) })).status).toBe(400);
    expect((await tell(id, "8.00", "2")).status).toBe(409);
    expect((await now(id)).status).toBe("held");
    expect((await tell(id, "800.00", "2")).status).toBe(200);
    expect(await now(id)).toMatchObject({ status: "paid", payment: "320025" });
    expect((await tell(id, "800.00", "2")).status).toBe(200);
    expect((await now(id)).note).toBe("");
    expect((await tell("C3-AAAAAA", "800.00", "2")).status).toBe(404);
  });

  it("can fail, take its time, or take money back", async () => {
    const { id, until } = await order(["F5"]);
    await tell(id, "800.00", "-2", { status_message: "Do not honour" });
    expect(await now(id)).toMatchObject({ status: "held", note: "Do not honour" });
    await tell(id, "800.00", "0");
    expect((await now(id)).until!.getTime()).toBeGreaterThan(until!.getTime());
    await tell(id, "800.00", "2");
    await tell(id, "800.00", "-2");
    expect((await now(id)).status).toBe("paid");
    await tell(id, "800.00", "-3");
    expect((await now(id)).status).toBe("refunded");
    expect((await getShow(SHOW))?.taken).toEqual([]);
  });
});

describe("the door", () => {
  const here = { cinema: "", show: SHOW };

  it("opens once for every ticket, also at two doors", async () => {
    const { id } = await order(["F5", "F6"]);
    await server.markPaid(id, "payhere", "1");
    const text = `${id} 2027-01-01 19:30`;
    const answers = await Promise.all([check(text, here), check(text, here)]);
    expect(answers.map(({ result }) => result).sort()).toEqual(["again", "in"]);
    expect(answers[0]).toMatchObject({ seats: "F5 and F6", people: 2 });
    const [show] = (await showsOf(cinema, dayAt(starts))).filter((s) => s.id === SHOW);
    expect(show).toMatchObject({ sold: 2, inside: 2 });
    // Also for somebody who looks at another film.
    expect((await check(text, { cinema, show: "another" })).result).toBe("again");
    await undo(id);
    expect((await check(id.toLowerCase(), here)).result).toBe("in");
  });

  it("says why it stays closed", async () => {
    const paid = await order(["F5"]);
    await server.markPaid(paid.id, "payhere", "1");
    expect((await check(paid.id, { cinema, show: "another" })).result).toBe("other");
    expect((await check(paid.id, { cinema, show: "another" }, true)).result).toBe("in");
    const kept = await order(["G5"], { method: "counter" });
    expect(await check(kept.id, here)).toMatchObject({ result: "pay", due: 800 });
    await server.cancel(kept.id);
    expect((await check(kept.id, here)).result).toBe("gone");
    expect((await check(newCode(), here)).result).toBe("unknown");
    expect((await check("https://example.com", here)).result).toBe("unknown");
    expect((await check(`SAMPLE ${newCode()} 2027-01-01 19:30`, here)).result).toBe(
      "sample",
    );
    const test = await order(["H5"], { method: "test" });
    await server.markPaid(test.id, "test");
    expect((await check(test.id, here)).result).toBe("sample");
  });
});

describe("the list of orders", () => {
  it("finds people by what they remember", async () => {
    const { id } = await order(["F5"]);
    await order(["G5"], { name: "100% Kamala", phone: "", email: "", method: "counter" });
    const find = async (q: string) =>
      (await findOrders({ q })).rows.map((row) => row.order.name);
    expect(await find(id.toLowerCase())).toEqual(["Nimal Perera"]);
    expect(await find("071 234 5678")).toEqual(["Nimal Perera"]);
    expect(await find("nimal@")).toEqual(["Nimal Perera"]);
    expect(await find("100%")).toEqual(["100% Kamala"]);
    expect(await find("%")).toEqual(["100% Kamala"]);
    expect(await find("kamala")).toEqual(["100% Kamala"]);
    expect((await findOrders({ status: "booked" })).n).toBe(1);
    expect((await findOrders({ day: dayAt(starts) })).n).toBe(2);
    expect((await findOrders({ day: "2020-01-01" })).n).toBe(0);
  });

  it("forgets names after two years and keeps the sums", async () => {
    const { id } = await order(["F5"]);
    await server.forgetOld();
    expect((await now(id)).name).toBe("Nimal Perera");
    await (
      await db()
    )
      .update(orders)
      .set({ created: new Date(moment("2024-01-01", "12:00")) })
      .where(eq(orders.id, id));
    await server.forgetOld();
    expect(await now(id)).toMatchObject({ name: "", phone: "", email: "", total: 800 });
  });

  it("knows which seats of a hall people have for coming films", async () => {
    await order(["F5"]);
    expect(await soldAhead("test-hall")).toEqual(["F5"]);
  });
});

describe("codes and numbers", () => {
  it("are read however they are written", () => {
    expect(codeIn("c3-7kq2xm")).toBe("C3-7KQ2XM");
    expect(codeIn("SAMPLE C3-7KQ2XM 2027-01-02 19:30")).toBe("C3-7KQ2XM");
    expect(codeIn("C3 7KQ2XM")).toBe("C3-7KQ2XM");
    expect(codeIn("7kq2xm")).toBe("C3-7KQ2XM");
    for (const wrong of ["", "C3-", "hello world", "C3-7KQ2XMAA"])
      expect(codeIn(wrong)).toBe("");
    for (let i = 0; i < 200; i++) {
      const code = newCode();
      expect(codeIn(code)).toBe(code);
    }
    expect(isMobile("071 234 5678")).toBe(true);
    expect(isMobile("011 234 5678")).toBe(false);
    for (const written of ["0712345678", "+94 71 234 5678", "0094-71-2345678"])
      expect(plainPhone(written)).toBe("+94712345678");
  });
});

describe("food and offers", () => {
  const offer = async (values: Partial<typeof offers.$inferInsert>) => {
    const database = await db();
    await database.delete(offers);
    await database
      .insert(offers)
      .values({ id: "test", title: "Test", cut: "percent", value: 50, ...values });
  };
  beforeAll(async () => {
    await (await db()).insert(foods).values([
      { id: "test-tea", name: "Tea", price: 300 },
      { id: "test-cake", name: "Cake", price: 500, cinemas: ["somewhere-else"] },
      { id: "test-soup", name: "Soup", price: 500, active: false },
    ]);
  });
  beforeEach(async () => {
    await (await db()).delete(offers);
  });

  it("cost what the menu says", async () => {
    const { lines, total } = await order(["F5", "F6"], { food: { "test-tea": 2 } });
    expect(total).toBe(2200);
    expect(lines.at(-1)).toEqual({ label: "Tea", count: 2, amount: 600, kind: "food" });
  });

  it("have to be on the menu, and not by the hundred", async () => {
    const baskets: Basket[] = [
      { "test-cake": 1 },
      { "test-soup": 1 },
      { nothing: 1 },
      // The samples are off.
      { popcorn: 1 },
      { "test-tea": 21 },
      { "test-tea": -1 },
      { "test-tea": 0.5 },
      { "test-tea": NaN },
    ];
    for (const food of baskets)
      expect(await server.hold(wish(["F5"], { food }))).toMatchObject({ field: "food" });
    expect(await (await db()).select().from(orders)).toHaveLength(0);
  });

  it("count by themselves, or with a code", async () => {
    await offer({});
    expect((await order(["F5", "F6"])).total).toBe(800);
    await offer({ code: "HALF" });
    expect((await order(["F7", "F8"])).total).toBe(1600);
    const { total, offer: used } = await order(["F9", "F10"], { code: "half " });
    expect([total, used]).toEqual([800, "test"]);
    expect(await server.hold(wish(["F4"], { code: "HALV" }))).toMatchObject({
      field: "code",
    });
    await offer({ code: "HALF", state: "off" });
    expect(await server.hold(wish(["F4"], { code: "HALF" }))).toMatchObject({
      field: "code",
    });
  });

  it("are never more expensive than they looked", async () => {
    expect(await server.hold(wish(["F5"], { total: 700 }))).toMatchObject({
      field: "total",
      error: expect.stringContaining("Rs. 800"),
    });
    expect((await order(["F5"], { total: 800 })).total).toBe(800);
  });

  it("are paid already when nothing is left to pay", async () => {
    await offer({ value: 100 });
    const free = await order(["F5"]);
    expect(free).toMatchObject({ total: 0, status: "paid", method: "free" });
  });

  it("end when they are used up, also in the same moment", async () => {
    await offer({ code: "FIRST", most: 2 });
    const answers = await Promise.all(
      ["F4", "F5", "F6", "F7"].map((seat) =>
        server.hold(wish([seat], { code: "FIRST" })),
      ),
    );
    expect(answers.filter((answer) => "order" in answer)).toHaveLength(2);
    for (const answer of answers)
      if ("error" in answer) expect(answer.field).toBe("code");
    // The seats of the others are free.
    expect((await getShow(SHOW))?.taken).toHaveLength(2);
    // Whoever did not pay gives the offer back.
    const [first] = await (await db()).select().from(orders);
    await late(first.id);
    await order(["F8"], { code: "FIRST" });
  });

  it("are handed out at the counter", async () => {
    const paid = await order(["F5"], { method: "cash", food: { "test-tea": 1 } });
    await order(["F6"], { method: "cash" });
    const kept = await order(["F7"], { method: "counter", food: { "test-tea": 3 } });
    const day = dayAt(starts);
    const list = async () =>
      (await foodOf(cinema, day)).map(({ code, due, served }) => [code, due, !!served]);
    expect(await list()).toEqual([
      [paid.id, 0, false],
      [kept.id, 1700, false],
    ]);
    await server.serve(paid.id, true);
    expect((await list())[0]).toEqual([paid.id, 0, true]);
    const full = (await server.orderFull(paid.key))!;
    expect(server.ticketOf(full)).toMatchObject({ food: "1 Tea", served: true });
    await server.cancel(kept.id);
    expect(await list()).toHaveLength(1);
  });

  it("are free for guests, and the counter still knows what to give", async () => {
    const guest = await order(["F5"], {
      method: "free",
      seller: "Kumari",
      food: { "test-tea": 2 },
    });
    expect(guest.total).toBe(0);
    expect(guest.lines).toEqual([{ label: "Tea", count: 2, amount: 0, kind: "food" }]);
  });
});
