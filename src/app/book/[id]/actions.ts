"use server";

import { isEmail } from "@/admin/state";
import { isMobile, plainPhone } from "@/lib/phone";
import type { Offer } from "@/lib/extras";
import type { Line, Party } from "@/lib/seats";
import { extraOf, offerBy, offerWith, publicOffer, type Extra } from "@/server/extras";
import { allow, caller } from "@/server/limits";
import * as orders from "@/server/orders";
import { checkout } from "@/server/payhere";
import { currentPerson, keepPhone } from "@/server/people";
import { getShow } from "@/server/programme";

export interface BookWish extends Extra {
  show: string;
  seats: string[];
  party: Party;
  name: string;
  phone: string;
  email: string;
  way: string;
  /** The price on the screen. */
  total: number;
  /** An order of the same tab that was not paid. */
  before?: string;
}

export type BookAnswer =
  | {
      error: string;
      gone?: string[];
      fields?: Record<string, string>;
      field?: "code" | "food" | "total";
    }
  | {
      /** Where the visitor goes next. */
      go: string;
      held?: string;
      pay?: { action: string; fields: Record<string, string> };
    };

/** A visitor books seats. Nothing that arrives here is believed, least of all a price. */
export async function book(wish: BookWish): Promise<BookAnswer> {
  const [name, phone, email] = [wish.name, wish.phone, wish.email].map((text) =>
    String(text ?? "")
      .trim()
      .slice(0, 120),
  );
  const ways = await orders.waysToPay();
  const way = ways.find((one) => one === wish.way);
  if (!way || way === "phone")
    return { error: "This way to pay is not open any more. Please choose again." };
  const fields: Record<string, string> = {
    ...(name.length < 2 && { name: "Please tell us your name." }),
    ...(!isMobile(phone) && { phone: "Please enter a Sri Lankan mobile number." }),
    ...((way === "payhere" || email) &&
      !isEmail(email) && { email: "Please enter your email address." }),
  };
  if (Object.keys(fields).length) return { error: "Please look again.", fields };
  // Somebody could block a whole hall without paying.
  if (!(await allow(`book:${await caller()}`, 25, 3600)))
    return { error: "That were many bookings. Please try again in an hour, or call us." };

  const me = await currentPerson();
  if (me && me.phone !== plainPhone(phone)) await keepPhone(me.id, plainPhone(phone));
  const answer = await orders.hold({
    show: String(wish.show),
    seats: Array.isArray(wish.seats) ? wish.seats.map(String).slice(0, 20) : [],
    party: {
      adults: Number(wish.party?.adults),
      children: Number(wish.party?.children),
    },
    name,
    phone: plainPhone(phone),
    email,
    method: way,
    ...extraOf(wish),
    before: wish.before && String(wish.before),
    person: me?.id,
  });
  if ("error" in answer) return answer;
  const { order } = answer;
  const go = `/order/${order.key}`;
  if (way === "counter" || order.status === "paid") return { go };
  if (way === "test") return { go: `/pay/${order.key}`, held: order.key };
  const full = await orders.orderFull(order.key);
  if (!full) return { error: "Something went wrong. Please try again." };
  return {
    go,
    held: order.key,
    pay: checkout(order, full.film.title, full.cinema.town),
  };
}

/** The visitor came back without paying, and starts from the seats they had. */
export async function letGo(key: string): Promise<
  | {
      seats: string[];
      party: Party;
      lines: Line[];
      /** The offer whose code they have typed. */
      coupon?: Offer;
    }
  | undefined
> {
  const gone = await orders.letGo(String(key));
  if (!gone) return undefined;
  const offer = gone.offer ? await offerWith(gone.offer) : undefined;
  return {
    seats: gone.seats,
    party: gone.party,
    lines: gone.lines,
    coupon: offer?.code ? publicOffer(offer) : undefined,
  };
}

/** Somebody has typed a code and wants to see what it does. */
export async function tryCode(
  code: string,
  id: string,
  size: number,
): Promise<{ offer: Offer } | { error: string }> {
  // Nobody should find a code by trying all of them.
  if (!(await allow(`code:${await caller()}`, 40, 3600)))
    return { error: "That were many tries. Please wait an hour." };
  const found = await getShow(String(id));
  if (!found) return { error: "This show is not on sale any more." };
  const answer = await offerBy(String(code).slice(0, 40), {
    cinema: found.show.cinema,
    day: found.show.day,
    people: Number(size) || 1,
  });
  return "error" in answer ? answer : { offer: publicOffer(answer.offer) };
}
