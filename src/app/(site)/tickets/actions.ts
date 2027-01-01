"use server";

import type { Ticket } from "@/lib/tickets";
import { orderFull, ticketOf } from "@/server/orders";

/** What the cinema knows about the tickets on a phone. Only somebody with the keys can ask. */
export async function freshen(keys: string[]): Promise<Ticket[]> {
  const list = Array.isArray(keys) ? keys.slice(0, 20).map(String) : [];
  const found = await Promise.all(list.map((key) => orderFull(key)));
  return found.flatMap((full) => (full ? ticketOf(full) : []));
}
