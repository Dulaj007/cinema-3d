"use client";

import { AirVent, Glasses, Projector, Sparkles, Speaker } from "lucide-react";
import { useState } from "react";
import { layoutOf, viewFrom, type Layout } from "@/hall/layout";
import type { Film } from "@/lib/film";
import { HallView } from "./hall-view";
import { SeatMap } from "./seat-map";
import { useCinema } from "./site";

const nobody: ReadonlySet<string> = new Set();

/** Every hall of the chosen cinema. */
export function Halls({ film }: { film: Film }) {
  const { halls } = useCinema();
  const [picked, setPicked] = useState("");
  const hall = halls.find(({ id }) => id === picked) ?? halls[0];
  if (!hall) return <p className="text-soft">This cinema has no hall yet.</p>;
  return (
    <>
      {halls.length > 1 && (
        <div role="group" aria-label="Hall" className="rail mb-5 gap-2 py-1">
          {halls.map(({ id, name, seats }) => (
            <button
              key={id}
              type="button"
              aria-pressed={id === hall.id}
              onClick={() => setPicked(id)}
              className="bg-panel text-soft hover:text-text aria-pressed:bg-text aria-pressed:text-night min-h-11 rounded-full px-4.5 text-[15px] font-medium transition-colors"
            >
              {name}, {seats} seats
            </button>
          ))}
        </div>
      )}
      <HallTour key={hall.id} film={film} layout={layoutOf(hall.plan)} />
    </>
  );
}

/** Sit in every seat of a hall, without a booking. */
export function HallTour({ film, layout }: { film: Film; layout: Layout }) {
  const [seat, setSeat] = useState(() =>
    layout.seats.reduce((best, other) =>
      viewFrom(other, layout.screen).score > viewFrom(best, layout.screen).score
        ? other
        : best,
    ),
  );
  const view = viewFrom(seat, layout.screen);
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
      <div className="sticky top-[4.75rem] z-10 -mx-4.5 self-start has-data-big:z-[60] md:mx-0 lg:static">
        <HallView
          film={film}
          layout={layout}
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
        <SeatMap layout={layout} taken={nobody} chosen={[seat]} onTap={setSeat} />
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

/** What the chosen cinema is equipped with. */
export function Equipment() {
  const { equipment } = useCinema();
  if (!equipment.length) return null;
  const icon = (name: string) =>
    /sound|dolby|atmos|speaker/i.test(name)
      ? Speaker
      : /\b3d\b/i.test(name)
        ? Glasses
        : /air/i.test(name)
          ? AirVent
          : /project|laser|\dk\b|screen/i.test(name)
            ? Projector
            : Sparkles;
  return (
    <ul className="border-line mt-14 grid grid-cols-2 gap-x-6 gap-y-8 border-t pt-10 md:mt-20 md:grid-cols-4">
      {equipment.map((name) => {
        const Icon = icon(name);
        return (
          <li key={name}>
            <Icon className="text-ember size-8" strokeWidth={1.5} aria-hidden />
            <span className="font-display mt-3 block text-xl font-semibold">{name}</span>
          </li>
        );
      })}
    </ul>
  );
}
