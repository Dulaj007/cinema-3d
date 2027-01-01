import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { rupees } from "@/lib/site";
import { orderFull } from "@/server/orders";
import { fail, pay } from "./actions";

export const metadata: Metadata = { title: "Test payment", robots: { index: false } };
export const dynamic = "force-dynamic";

/** Stands in for the payment company until it is connected. */
export default async function Page({ params }: { params: Promise<{ key: string }> }) {
  const full = await orderFull((await params).key);
  if (!full || full.order.method !== "test") notFound();
  const { order, film } = full;
  if (order.status !== "held") redirect(`/order/${order.key}`);
  return (
    <main
      id="main"
      className="grid flex-1 place-content-center gap-6 bg-[#eef0f4] px-4 py-16 text-[#1a1f2b]"
    >
      <div className="w-full max-w-sm rounded-2xl bg-white p-7 shadow-xl">
        <p className="w-fit rounded-md bg-[#fff1d6] px-2.5 py-1 text-[13px] font-medium text-[#7a4a00]">
          Test, nothing is charged
        </p>
        <h1 className="mt-5 font-sans text-2xl font-semibold">{rupees(order.total)}</h1>
        <p className="mt-1 text-[#5b6475]">
          {film.title}, {order.seats.join(", ")}
        </p>
        <p className="mt-5 text-[15px] leading-relaxed text-[#5b6475]">
          The real site opens the page of PayHere here, where visitors pay by card or
          wallet.
        </p>
        <form className="mt-7 grid gap-2.5">
          <input type="hidden" name="key" value={order.key} />
          <button
            formAction={pay}
            className="min-h-12 rounded-xl bg-[#1f5eff] font-semibold text-white"
          >
            Pay
          </button>
          <button
            formAction={fail}
            className="min-h-12 rounded-xl bg-[#eef0f4] font-medium"
          >
            Cancel
          </button>
        </form>
      </div>
    </main>
  );
}
