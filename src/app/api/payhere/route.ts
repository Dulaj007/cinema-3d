import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { orders } from "@/db/schema";
import { cancel, markPaid, record, wait } from "@/server/orders";
import { readNotice } from "@/server/payhere";

/**
 * PayHere tells us here what happened to a payment, from their server to ours. The same message
 * can arrive twice, late, or never, and somebody may try to send one of their own.
 */
export async function POST(request: Request) {
  const form = await request.formData().catch(() => undefined);
  const data = Object.fromEntries(
    [...(form?.entries() ?? [])].map(([key, value]) => [key, String(value)]),
  );
  const notice = readNotice(data);
  if (!notice) return new Response("Not signed by PayHere", { status: 400 });
  const [order] = await (
    await db()
  )
    .select()
    .from(orders)
    .where(eq(orders.id, notice.order));
  if (!order) return new Response("No such order", { status: 404 });
  switch (notice.code) {
    case 2:
      if (notice.amount !== order.total) {
        await record(
          "PayHere",
          `has Rs. ${notice.amount} for ${order.id}, but it costs Rs. ${order.total}. Please look.`,
        );
        return new Response("Wrong amount", { status: 409 });
      }
      await markPaid(order.id, "payhere", notice.payment);
      break;
    case 0:
      await wait(order.id);
      break;
    case -3:
      // The bank took the money back. The seats go to somebody else.
      await cancel(order.id, `Taken back by the bank, payment ${notice.payment}.`, true);
      await record("PayHere", `says the bank took the money for ${order.id} back.`);
      break;
    default:
      // Cancelled or failed: the visitor can try again until the time is over.
      await (
        await db()
      )
        .update(orders)
        .set({ note: notice.message.slice(0, 200) })
        .where(and(eq(orders.id, order.id), eq(orders.status, "held")));
  }
  return new Response("ok");
}
