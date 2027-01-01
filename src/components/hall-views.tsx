"use client";

import Image from "next/image";
import { useState } from "react";
import { MEASURED, viewFrom } from "@/hall/layout";
import { HallPlan } from "./hall-plan";

/** Pictures of the measured hall, drawn by tools/stills.mjs from exactly these seats. */
const spots = [
  {
    seat: "K12",
    name: "First row",
    note: "You look up, and the picture is all around you.",
  },
  {
    seat: "F12",
    name: "Middle",
    note: "The screen fills your view and your neck stays relaxed.",
  },
  {
    seat: "C12",
    name: "Last row",
    note: "Everything at one glance, above most of the heads.",
  },
  {
    seat: "B9",
    name: "Couple box",
    note: "Two seats behind walls of your own, higher than all rows.",
  },
];

export function HallViews() {
  const [index, setIndex] = useState(1);
  const [seen, setSeen] = useState([1]);
  const spot = spots[index];
  const view = viewFrom(MEASURED.byId.get(spot.seat)!, MEASURED.screen);
  const pick = (i: number) => {
    setIndex(i);
    if (!seen.includes(i)) setSeen([...seen, i]);
  };
  return (
    <div className="bg-panel mt-8 overflow-hidden rounded-3xl md:mt-10">
      <div className="bg-night relative aspect-4/3 overflow-hidden sm:aspect-video lg:aspect-[2.1/1]">
        {spots.map(({ seat, name }, i) =>
          seen.includes(i) ? (
            <Image
              key={seat}
              src={`/views/${seat.toLowerCase()}.webp`}
              alt={
                i === index
                  ? `The screen, seen from seat ${seat} (${name.toLowerCase()})`
                  : ""
              }
              fill
              sizes="(max-width: 1280px) 100vw, 1216px"
              className={`object-cover transition-opacity duration-500 ${i === index ? "opacity-100" : "opacity-0"}`}
            />
          ) : null,
        )}
        <HallPlan
          layout={MEASURED}
          seats={[spot.seat]}
          className="absolute right-3 bottom-3 h-28 rounded-xl bg-[#0c0a0fc4] p-2 md:right-6 md:bottom-6 md:h-48 md:p-3"
        />
      </div>
      <div className="grid gap-5 p-4 md:grid-cols-[auto_1fr] md:items-center md:gap-10 md:p-7">
        <div
          role="group"
          aria-label="Seat"
          className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 md:order-2 md:justify-self-end"
        >
          {spots.map(({ seat, name }, i) => (
            <button
              key={seat}
              type="button"
              aria-pressed={i === index}
              onClick={() => pick(i)}
              className="bg-raised text-soft hover:text-text aria-pressed:bg-ember aria-pressed:text-night min-h-12 rounded-xl px-4 text-[15px] font-medium transition-colors"
            >
              {name}
            </button>
          ))}
        </div>
        <p aria-live="polite" className="min-h-[4.5rem] md:min-h-0">
          <span className="font-display text-xl font-semibold">
            {Math.round(view.distance)} m from the screen
          </span>
          <span className="text-soft mt-1 block">{spot.note}</span>
        </p>
      </div>
    </div>
  );
}
