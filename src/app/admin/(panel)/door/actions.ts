"use server";

import { revalidatePath } from "next/cache";
import { codeIn } from "@/lib/orders";
import { rupees } from "@/lib/site";
import * as door from "@/server/door";
import { markPaid, serve as serveFood } from "@/server/orders";
import { note, requireAdmin } from "@/server/sessions";

const text = (value: unknown, most = 200) => String(value ?? "").slice(0, most);
const place = ({ cinema, show }: door.Place) => ({
  cinema: text(cinema),
  show: show ? text(show) : undefined,
});

export async function check(code: string, at: door.Place, anyway?: boolean) {
  const me = await requireAdmin("manager", "door");
  const answer = await door.check(text(code), place(at), anyway === true);
  if (answer.result === "in") {
    if (anyway) await note(me, `let ${answer.code} in to another film`);
    revalidatePath("/admin/door");
  }
  return answer;
}

export async function undo(code: string) {
  await requireAdmin("manager", "door");
  await door.undo(codeIn(text(code)));
  revalidatePath("/admin/door");
}

/** Food over the counter, or back again after a wrong tap. */
export async function serve(code: string, done: boolean) {
  await requireAdmin("manager", "door");
  await serveFood(codeIn(text(code)), done === true);
  revalidatePath("/admin/pickup");
}

/** The money for reserved seats, taken at the door, and then they come in. */
export async function take(code: string, method: "cash" | "card", at: door.Place) {
  const me = await requireAdmin("manager", "door");
  const id = codeIn(text(code));
  const order = await markPaid(id, method === "card" ? "card" : "cash");
  if (order?.status === "paid")
    await note(me, `took ${rupees(order.total)} for ${id} at the door`);
  revalidatePath("/admin/door");
  return door.check(id, place(at), true);
}
