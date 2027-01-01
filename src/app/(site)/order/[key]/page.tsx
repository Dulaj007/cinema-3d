import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { OrderView } from "@/components/order";
import { orderFull, ticketOf } from "@/server/orders";
import { checkout } from "@/server/payhere";

export const metadata: Metadata = {
  title: "Your order",
  // Whoever has the address has the ticket, so it must not end up in a search engine.
  robots: { index: false, follow: false },
  referrer: "strict-origin",
};
export const dynamic = "force-dynamic";

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ key: string }>;
  searchParams: Promise<{ from?: string }>;
}) {
  const [{ key }, { from }] = await Promise.all([params, searchParams]);
  const full = /^[\w-]{20,40}$/.test(key) ? await orderFull(key) : undefined;
  if (!full) notFound();
  const { order, film, cinema } = full;
  return (
    <div className="wrap pt-10 md:pt-16">
      <OrderView
        ticket={ticketOf(full)}
        status={order.status}
        until={order.until?.getTime()}
        phone={cinema.phone}
        from={from}
        problem={order.status === "held" ? order.note : ""}
        pay={
          order.status !== "held"
            ? undefined
            : order.method === "test"
              ? { page: `/pay/${key}` }
              : { form: checkout(order, film.title, cinema.town) }
        }
      />
    </div>
  );
}
