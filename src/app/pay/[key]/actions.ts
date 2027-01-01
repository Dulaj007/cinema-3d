"use server";

import { redirect } from "next/navigation";
import { markPaid, orderFull } from "@/server/orders";

const read = async (data: FormData) => {
  const full = await orderFull(String(data.get("key")));
  // Only an order that was made as a test can be paid with a button.
  if (full?.order.method !== "test" || !full.order.test) redirect("/");
  return full.order;
};

export async function pay(data: FormData) {
  const order = await read(data);
  await markPaid(order.id, "test", `TEST-${order.id}`);
  redirect(`/order/${order.key}?from=payment`);
}

export async function fail(data: FormData) {
  const order = await read(data);
  redirect(`/order/${order.key}?from=cancel`);
}
