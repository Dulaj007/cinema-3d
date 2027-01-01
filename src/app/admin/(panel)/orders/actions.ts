"use server";

import { and, eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { reader, type State } from "@/admin/state";
import type { BookAnswer, BookWish } from "@/app/book/[id]/actions";
import { db } from "@/db";
import { orders } from "@/db/schema";
import { METHOD, type Method } from "@/lib/orders";
import { isMobile, plainPhone } from "@/lib/phone";
import { rupees } from "@/lib/site";
import { extraOf } from "@/server/extras";
import { mailTicket } from "@/server/mail";
import { cancel, hold, markPaid, orderFull, serve } from "@/server/orders";
import { note, requireAdmin } from "@/server/sessions";

/** One action for all buttons of an order, so that it answers in one place. */
export async function changeOrder(_: State, data: FormData): Promise<State> {
  const me = await requireAdmin("manager");
  const { text } = reader(data);
  const id = text("id");
  const what = text("do");
  const full = await orderFull(id, "id");
  if (!full) return { error: "This order does not exist any more." };
  const { order } = full;
  // The page shows what has changed, whatever it is.
  refresh();
  switch (what) {
    case "cash":
    case "card": {
      const paid = await markPaid(id, what);
      await note(me, `took ${rupees(order.total)} for ${id} (${METHOD[what]})`);
      return paid?.status === "paid"
        ? { ok: "Paid." }
        : { error: "Somebody else has these seats by now. Do not take the money." };
    }
    case "cancel": {
      const gone = await cancel(id, text("reason", 200));
      await note(me, `cancelled ${id}`);
      const now = await orderFull(id, "id");
      if (now) await mailTicket(now);
      return {
        ok:
          gone?.status === "refund"
            ? `Cancelled. Please pay back ${rupees(order.total)}.`
            : "Cancelled. The seats are free again.",
      };
    }
    case "refunded": {
      if (order.status !== "refund") return { error: "There is nothing to pay back." };
      await (
        await db()
      )
        .update(orders)
        .set({ status: "refunded" })
        .where(eq(orders.id, id));
      await note(me, `paid back ${rupees(order.total)} for ${id}`);
      return { ok: "Done." };
    }
    case "served":
    case "unserved": {
      await serve(id, what === "served");
      return { ok: what === "served" ? "Handed out." : "Not handed out yet." };
    }
    case "note": {
      await (
        await db()
      )
        .update(orders)
        .set({ note: text("note", 1000) })
        .where(eq(orders.id, id));
      return { ok: "Saved." };
    }
    case "mail":
      return (await mailTicket(full))
        ? { ok: `Sent to ${order.email}.` }
        : { error: "The email could not be sent. See Connections." };
    case "unused": {
      await (
        await db()
      )
        .update(orders)
        .set({ used: null })
        .where(and(eq(orders.id, id), eq(orders.status, "paid")));
      await note(me, `made ${id} valid again`);
      return { ok: "The ticket is valid again." };
    }
  }
  return { error: "Nothing was changed." };
}

/** Somebody stands at the counter and pays now. */
export async function sell(wish: BookWish): Promise<BookAnswer> {
  const me = await requireAdmin("manager", "door");
  const method = (["cash", "card", "free"] as Method[]).find((one) => one === wish.way);
  if (!method) return { error: "Choose how it is paid." };
  const [name, phone, email] = [wish.name, wish.phone, wish.email].map((text) =>
    String(text ?? "")
      .trim()
      .slice(0, 120),
  );
  const answer = await hold({
    show: String(wish.show),
    seats: wish.seats.map(String),
    party: {
      adults: Number(wish.party.adults),
      children: Number(wish.party.children),
    },
    name,
    phone: isMobile(phone) ? plainPhone(phone) : "",
    email,
    method,
    ...extraOf(wish),
    seller: me.name,
  });
  if ("error" in answer) return answer;
  return { go: `/admin/sell/done/${answer.order.id}` };
}

/** From the search field of another page. */
export async function findOrder(data: FormData) {
  redirect(`/admin/orders?q=${encodeURIComponent(reader(data).text("q", 100))}`);
}
