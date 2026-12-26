"use client";

import { useState } from "react";
import type { Film } from "@/data/films";
import { SEAT_BY_ID, viewFrom, type Seat } from "@/hall/layout";
import { HallView } from "./hall-view";
import { SeatMap } from "./seat-map";

const nobody: ReadonlySet<string> = new Set();

/** Sit in every seat of the hall, without a booking. */
export function HallTour({ film }: { film: Film }) {
  const [seat, setSeat] = useState<Seat>(SEAT_BY_ID.get("F12")!);
  const view = viewFrom(seat);
  const facts = [
    ["To the screen", `${view.distance.toFixed(1)} m`],
    ["Screen fills", `${Math.round(view.width)}° of your view`],
    ["Head goes up", `${Math.round(view.up)}° to the top edge`],
  ];
  return (
    <div
      className="grid gap-4 lg:grid-cols-[1.5fr_1fr] lg:gap-6"
      style={{ "--accent": film.accent } as React.CSSProperties}
    >
      <div className="sticky top-[4.75rem] z-10 -mx-4.5 self-start md:mx-0 lg:static">
        <HallView
          film={film}
          seat={seat}
          taken={nobody}
          className="h-[clamp(12rem,36svh,22rem)] md:rounded-3xl lg:h-[36rem]"
        >
          <p aria-live="polite" className="leading-tight">
            <span className="font-display text-2xl font-bold">{seat.id}</span>
            <span className="text-soft block text-[14px]">
              {seat.box ? "Couple box" : view.label}
            </span>
          </p>
        </HallView>
      </div>
      <div className="lg:bg-panel lg:rounded-3xl lg:p-6">
        <SeatMap taken={nobody} chosen={[seat]} onTap={setSeat} />
      </div>
      <dl className="grid grid-cols-3 gap-3 lg:col-span-2">
        {facts.map(([name, value]) => (
          <div key={name} className="bg-panel rounded-2xl p-3.5 md:p-5">
            <dt className="text-faint text-[13px] md:text-base">{name}</dt>
            <dd className="font-display mt-1 text-base leading-tight font-bold md:text-2xl">
              {value}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
