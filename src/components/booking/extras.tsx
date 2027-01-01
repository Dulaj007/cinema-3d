"use client";

import { Minus, Plus, TicketPercent, X } from "lucide-react";
import Image from "next/image";
import { useId, useState, type MouseEvent } from "react";
import {
  MOST_FOOD,
  against,
  cutName,
  pieces,
  type Basket,
  type Food,
  type Offer,
  type Visit,
} from "@/lib/extras";
import { rupees, servingText } from "@/lib/site";
import { useSite } from "@/components/site";

/** Popcorn and drinks, a thumb away from the payment. */
export function Snacks({
  menu,
  basket,
  onChange,
}: {
  menu: Food[];
  basket: Basket;
  onChange: (basket: Basket) => void;
}) {
  const site = useSite().food;
  if (!menu.length) return null;
  const full = pieces(basket) >= MOST_FOOD;
  const button =
    "grid size-10 place-content-center rounded-full bg-raised hover:bg-[#2c2535] disabled:opacity-35";
  return (
    <section aria-labelledby="snacks" className="mt-8">
      <h2 id="snacks" className="text-2xl">
        {site.title || site.name}
      </h2>
      <p className="text-soft mt-1 text-[15px]">{servingText(site)}</p>
      <ul className="rail mt-4 gap-3">
        {menu.map((food) => {
          const n = basket[food.id] ?? 0;
          const set = (to: number, event: MouseEvent<HTMLElement>) => {
            const card = event.currentTarget.closest("li");
            onChange({ ...basket, [food.id]: to });
            // The button that was tapped may be another one now. This also brings the whole card
            // into view when only half of it was there.
            if (!n || !to)
              requestAnimationFrame(() =>
                card?.querySelector<HTMLElement>("[data-more]")?.focus(),
              );
          };
          return (
            <li
              key={food.id}
              className={`bg-panel relative flex w-36 flex-col overflow-hidden rounded-2xl after:pointer-events-none after:absolute after:inset-0 after:rounded-2xl after:border-2 ${n ? "after:border-ember" : "after:border-transparent"}`}
            >
              <span className="relative block aspect-square">
                {food.picture && (
                  <Image
                    src={food.picture}
                    alt=""
                    fill
                    sizes="144px"
                    className="object-cover"
                  />
                )}
              </span>
              <span className="flex-1 px-3 pt-2 leading-tight">
                <span className="block text-[15px] font-medium">{food.name}</span>
                <span className="text-soft mt-0.5 block text-[14px] tabular-nums">
                  {rupees(food.price)}
                </span>
              </span>
              <span
                role="group"
                aria-label={food.name}
                className="flex items-center justify-between p-2"
              >
                {n > 0 ? (
                  <>
                    <button
                      type="button"
                      aria-label={`${food.name}: one less`}
                      onClick={(event) => set(n - 1, event)}
                      className={button}
                    >
                      <Minus className="size-4" />
                    </button>
                    <span
                      aria-live="polite"
                      className="font-display text-lg font-bold tabular-nums"
                    >
                      {n}
                    </span>
                    <button
                      type="button"
                      aria-label={`${food.name}: one more`}
                      data-more
                      disabled={full}
                      onClick={(event) => set(n + 1, event)}
                      className={button}
                    >
                      <Plus className="size-4" />
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    aria-label={`Add ${food.name}`}
                    data-more
                    disabled={full}
                    onClick={(event) => set(1, event)}
                    className="bg-raised flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full text-[14px] font-medium hover:bg-[#2c2535] disabled:opacity-35"
                  >
                    <Plus className="size-4" aria-hidden /> Add
                  </button>
                )}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** For a code from a poster or a message. Most people have none, so it starts as one line. */
export function CodeField({
  coupon,
  counts,
  visit,
  onTry,
  onDrop,
}: {
  coupon?: Offer;
  /** The offer that the bill has used. */
  counts?: Offer;
  visit: Visit;
  /** Answers with what is wrong. */
  onTry: (code: string) => Promise<string>;
  onDrop: () => void;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [wrong, setWrong] = useState("");
  const [busy, setBusy] = useState(false);

  async function use() {
    if (!text.trim() || busy) return;
    setBusy(true);
    setWrong(await onTry(text).catch(() => "There is no connection right now."));
    setBusy(false);
  }

  if (coupon) {
    const note =
      against(coupon, visit) ||
      (counts?.id === coupon.id
        ? ""
        : counts
          ? `${counts.title} saves you more, so that one counts.`
          : coupon.target === "food"
            ? "It counts as soon as you add a snack."
            : "");
    return (
      <div className="bg-panel mt-6 flex items-center gap-3 rounded-2xl py-2.5 pr-2 pl-4">
        <TicketPercent
          className="text-glow size-6 shrink-0"
          strokeWidth={1.6}
          aria-hidden
        />
        <p role="status" className="min-w-0 flex-1 leading-snug">
          <span className="block font-medium">
            {coupon.title}
            {cutName(coupon) && `, ${cutName(coupon)}`}
          </span>
          {note && <span className="text-soft block text-[14px]">{note}</span>}
        </p>
        <button
          type="button"
          aria-label={`Do not use ${coupon.code}`}
          onClick={() => {
            setText("");
            onDrop();
          }}
          className="text-soft hover:text-text grid size-11 shrink-0 place-content-center rounded-full"
        >
          <X className="size-5" />
        </button>
      </div>
    );
  }
  if (!open)
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="text-soft hover:text-text mt-5 flex min-h-11 items-center gap-2 text-[15px] font-medium"
      >
        <TicketPercent className="size-5" strokeWidth={1.6} aria-hidden /> I have a code
      </button>
    );
  return (
    <div className="mt-6">
      <label htmlFor={id} className="mb-1.5 block text-[15px] font-medium">
        Your code
      </label>
      <div className="flex gap-2">
        <input
          id={id}
          value={text}
          autoFocus
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={30}
          aria-invalid={Boolean(wrong)}
          aria-describedby={wrong ? `${id}-note` : undefined}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            // The form around it would pay.
            if (event.key !== "Enter") return;
            event.preventDefault();
            use();
          }}
          className="border-strong bg-panel aria-invalid:border-rose h-13 min-w-0 flex-1 rounded-xl border px-4 text-[17px] uppercase"
        />
        <button type="button" onClick={use} disabled={busy} className="ghost">
          Use it
        </button>
      </div>
      {wrong && (
        <p id={`${id}-note`} role="alert" className="mt-1.5 text-[14.5px] text-[#ff8ba5]">
          {wrong}
        </p>
      )}
    </div>
  );
}
