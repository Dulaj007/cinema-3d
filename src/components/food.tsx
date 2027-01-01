"use client";

import { Check, Copy, TicketPercent } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { kindsOf, menuOf, rulesOf, type Food, type Offer } from "@/lib/extras";
import { rupees } from "@/lib/site";
import { dayAt } from "@/lib/time";
import { useCinema } from "./site";
import { useNow } from "./time";

/** Snacks and offers on the front page. What it costs is on the page behind it. */
export function FoodTeaser({ menu, offers }: { menu: Food[]; offers: Offer[] }) {
  const { id } = useCinema();
  const foods = menuOf(menu, id).filter(({ picture }) => picture);
  const special = menuOf(offers, id).filter(({ picture }) => picture);
  if (!foods.length)
    return (
      <ul
        className={`mt-8 grid gap-4 md:mt-10 md:gap-5 ${["", "", "md:grid-cols-2", "md:grid-cols-3"][Math.min(special.length, 3)]}`}
      >
        {special.slice(0, 3).map((offer) => (
          <li key={offer.id} className="grid">
            <OfferLink
              offer={offer}
              shape={special.length > 1 ? "aspect-[5/4]" : "aspect-[5/4] md:aspect-[3/1]"}
            />
          </li>
        ))}
      </ul>
    );
  const [first] = special;
  return (
    <div className={`mt-8 grid gap-4 md:mt-10 md:gap-5 ${first ? "lg:grid-cols-2" : ""}`}>
      {first && (
        <OfferLink offer={first} shape="aspect-[5/4] sm:aspect-video lg:aspect-auto" />
      )}
      <ul
        className={`rail md:mx-0 md:grid md:gap-5 md:overflow-visible md:px-0 ${first ? "md:grid-cols-3" : "md:grid-cols-4"}`}
      >
        {foods.slice(0, first ? 6 : 8).map(({ id, name, picture }) => (
          <li key={id} className="w-40 md:w-auto">
            <Link href="/food" className="group block">
              <span className="relative block aspect-square overflow-hidden rounded-2xl">
                <Image
                  src={picture}
                  alt=""
                  fill
                  sizes="(max-width: 767px) 160px, 290px"
                  className="ease-soft object-cover transition-transform duration-700 group-hover:scale-[1.05]"
                />
              </span>
              <span className="mt-2.5 block leading-snug font-medium">{name}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

const OfferLink = ({ offer, shape }: { offer: Offer; shape: string }) => (
  <Link
    href="/food"
    className={`group relative flex items-end overflow-hidden rounded-3xl p-6 md:p-8 ${shape}`}
  >
    <Image
      src={offer.picture}
      alt=""
      fill
      sizes="(max-width: 1023px) 100vw, 600px"
      className="ease-soft object-cover transition-transform duration-700 group-hover:scale-[1.035]"
    />
    <span className="absolute inset-0 bg-gradient-to-t from-[#150c14f2] via-[#150c1466] via-45% to-[#150c1400]" />
    <span className="relative max-w-md">
      <span className="font-display block text-4xl leading-none font-bold md:text-5xl">
        {offer.title}
      </span>
      <span className="text-soft mt-2.5 block text-[17px] leading-snug">
        {offer.text}
      </span>
    </span>
  </Link>
);

/** All offers, and the menu of the chosen cinema. */
export function FoodList({
  menu,
  offers,
  now: server,
}: {
  menu: Food[];
  offers: Offer[];
  now: number;
}) {
  const { id, short } = useCinema();
  const today = dayAt(useNow(server));
  const running = menuOf(offers, id).filter(({ last }) => !last || last >= today);
  const kinds = kindsOf(menuOf(menu, id));
  if (!running.length && !kinds.length)
    return <p className="text-soft mt-10">Nothing here for {short} yet.</p>;
  return (
    <>
      {running.length > 0 && (
        <section aria-label="Offers" className="mt-8 md:mt-10">
          <ul
            className={`grid gap-4 md:gap-5 ${running.length > 1 ? "md:grid-cols-2" : ""} ${running.length > 2 ? "xl:grid-cols-3" : ""}`}
          >
            {running.map((offer) => (
              <OfferCard key={offer.id} offer={offer} today={today} />
            ))}
          </ul>
        </section>
      )}
      {/* Two short lists share a row. */}
      <div className="grid gap-x-5 gap-y-14 pt-14 md:grid-cols-4 md:gap-y-20 md:pt-20">
        {kinds.map(({ kind, foods }) => (
          <section
            key={kind}
            aria-label={kind || "Menu"}
            className={foods.length > 2 ? "md:col-span-4" : "md:col-span-2"}
          >
            {kind && <h2 className="text-3xl md:text-4xl">{kind}</h2>}
            <ul
              className={`mt-5 grid grid-cols-2 gap-x-4 gap-y-8 md:mt-6 md:gap-x-5 ${foods.length > 2 ? "md:grid-cols-4" : ""}`}
            >
              {foods.map((food) => (
                <li key={food.id}>
                  <span className="bg-panel relative block aspect-square overflow-hidden rounded-2xl">
                    {food.picture && (
                      <Image
                        src={food.picture}
                        alt=""
                        fill
                        sizes="(max-width: 767px) 50vw, 290px"
                        className="object-cover"
                      />
                    )}
                  </span>
                  <h3 className="mt-3 text-lg leading-tight">{food.name}</h3>
                  {food.text && <p className="text-soft mt-1 text-[15px]">{food.text}</p>}
                  <p className="mt-1 font-medium tabular-nums">{rupees(food.price)}</p>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}

function OfferCard({ offer, today }: { offer: Offer; today: string }) {
  const rules = rulesOf(offer, today);
  return (
    <li className="bg-panel flex flex-col overflow-hidden rounded-3xl">
      {offer.picture && (
        <span className="relative block aspect-video [mask-image:linear-gradient(#000_70%,#0000)]">
          <Image
            src={offer.picture}
            alt=""
            fill
            sizes="(max-width: 767px) 100vw, 600px"
            className="object-cover"
          />
        </span>
      )}
      <div className="flex flex-1 flex-col p-6 pt-4 md:p-7 md:pt-4">
        <h2 className="text-3xl">{offer.title}</h2>
        {offer.text && <p className="text-soft mt-2 text-[16px]">{offer.text}</p>}
        {(rules.length > 0 || offer.code) && (
          <div className="mt-auto flex flex-wrap items-center gap-2 pt-5">
            {offer.code && <Code code={offer.code} />}
            {rules.map((rule) => (
              <span
                key={rule}
                className="bg-raised text-soft rounded-full px-3.5 py-2 text-[14px] font-medium"
              >
                {rule}
              </span>
            ))}
          </div>
        )}
      </div>
    </li>
  );
}

/** A tap copies the code, so that nobody has to remember it on the way to the seats. */
function Code({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        await navigator.clipboard?.writeText(code).catch(() => {});
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }}
      className="text-glow border-glow/50 hover:border-glow flex min-h-11 items-center gap-2 rounded-full border border-dashed px-4 font-semibold tracking-wide"
    >
      <TicketPercent className="size-[18px]" aria-hidden />
      {code}
      {copied ? (
        <Check className="size-4" aria-hidden />
      ) : (
        <Copy className="size-4 opacity-70" aria-hidden />
      )}
      <span className="sr-only" aria-live="polite">
        {copied ? "Copied" : "Copy the code"}
      </span>
    </button>
  );
}
