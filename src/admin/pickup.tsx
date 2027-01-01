"use client";

import { Check, Undo2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { serve } from "@/app/admin/(panel)/door/actions";
import { codeIn } from "@/lib/orders";
import { rupees } from "@/lib/site";
import { clock, timeAt } from "@/lib/time";
import type { FoodOrder } from "@/server/door";
import { Badge, Nothing } from "./parts";

/** What people have ordered. It looks for new orders by itself. */
export function Pickup({
  orders,
  toSeat,
}: {
  orders: FoodOrder[];
  /** Somebody brings it, so the seats matter most. */
  toSeat?: boolean;
}) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [busy, start] = useTransition();
  useEffect(() => {
    const timer = setInterval(() => {
      if (!document.hidden) router.refresh();
    }, 20_000);
    return () => clearInterval(timer);
  }, [router]);

  // A scanner at the counter types the whole code, and people say their name.
  const code = codeIn(text);
  const words = text.trim().toLowerCase();
  const fits = ({ code: own, name, seats }: FoodOrder) =>
    !words ||
    own === code ||
    own.toLowerCase().includes(words) ||
    name.toLowerCase().includes(words) ||
    (toSeat && seats.toLowerCase().includes(words));
  const open = orders.filter((order) => !order.served && fits(order));
  const done = orders
    .filter((order) => order.served && fits(order))
    .sort((a, b) => b.served! - a.served!);

  return (
    <div className="grid gap-8">
      <div>
        <label className="mb-4 block max-w-md">
          <span className="sr-only">Code or name</span>
          <input
            type="search"
            value={text}
            onChange={(event) => setText(event.target.value)}
            autoComplete="off"
            placeholder="Code or name"
            className="border-strong bg-panel h-13 w-full rounded-xl border px-4 text-[17px]"
          />
        </label>
        {open.length ? (
          <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {open.map((order) => (
              <li key={order.code} className="bg-panel flex flex-col rounded-2xl p-5">
                <div className="flex items-start justify-between gap-3">
                  <p className="min-w-0 leading-snug">
                    <span className="font-display block text-xl font-bold">
                      {clock(timeAt(order.starts))}
                    </span>
                    <span className="text-soft block truncate text-[14px]">
                      {order.film}, {order.hall}
                    </span>
                  </p>
                  {order.due ? (
                    <Badge tone="warn">To pay: {rupees(order.due)}</Badge>
                  ) : (
                    order.inside && <Badge tone="good">Inside</Badge>
                  )}
                </div>
                <ul className="my-4 flex-1 text-lg leading-relaxed font-medium">
                  {order.food.map(({ label, count }) => (
                    <li key={label}>
                      <span className="text-glow mr-2 inline-block min-w-5 tabular-nums">
                        {count}
                      </span>
                      {label}
                    </li>
                  ))}
                </ul>
                {toSeat && (
                  <p className="font-display mb-1 text-xl font-bold">{order.seats}</p>
                )}
                <p className="text-soft mb-3 truncate text-[15px]">
                  {[order.code, order.name].filter(Boolean).join(", ")}
                </p>
                <button
                  type="button"
                  disabled={busy || order.due > 0}
                  onClick={() => start(() => serve(order.code, true))}
                  className="cta w-full disabled:opacity-50"
                >
                  <Check className="size-5" aria-hidden />
                  {order.due ? "Pay first" : "Served"}
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <Nothing>{words ? "No open order fits." : "Nothing to serve."}</Nothing>
        )}
      </div>
      {done.length > 0 && (
        <section>
          <h2 className="text-2xl">Served</h2>
          <ul className="bg-panel divide-line mt-3 divide-y rounded-2xl">
            {done.map((order) => (
              <li
                key={order.code}
                className="flex items-center justify-between gap-4 py-2 pr-2 pl-5"
              >
                <p className="min-w-0 truncate">
                  {order.food.map(({ label, count }) => `${count} ${label}`).join(", ")}
                  <span className="text-soft block truncate text-[14px]">
                    {[order.name || order.code, clock(timeAt(order.served!))].join(", ")}
                  </span>
                </p>
                <button
                  type="button"
                  disabled={busy}
                  aria-label={`${order.code} was not served`}
                  onClick={() => start(() => serve(order.code, false))}
                  className="text-soft hover:text-text grid size-11 shrink-0 place-content-center"
                >
                  <Undo2 className="size-5" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
