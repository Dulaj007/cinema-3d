"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { MEASURED, layoutOf, viewFrom, type Layout, type Seat } from "@/hall/layout";
import type { Film } from "@/lib/film";
import { HallView } from "./hall-view";
import { SeatMap, shapeOf } from "./seat-map";
import { useCinema } from "./site";

const nobody: ReadonlySet<string> = new Set();

/** The places that differ most, in words that everybody knows. */
function placesOf({ seats, rows }: Layout): { name: string; seat: Seat }[] {
  const middle = (all: Seat[]) =>
    all.reduce((best, seat) => (Math.abs(seat.x) < Math.abs(best.x) ? seat : best));
  const inRow = (row: { name: string }) =>
    middle(seats.filter((s) => s.row === row.name));
  const single = rows.filter(({ kind }) => kind === "seat");
  const boxes = rows.filter(({ kind }) => kind === "box");
  return [
    ...(single.length > 2
      ? [
          { name: "Front", seat: inRow(single[0]) },
          { name: "Middle", seat: inRow(single[single.length >> 1]) },
          { name: "Back", seat: inRow(single[single.length - 1]) },
        ]
      : single.map((row) => ({ name: `Row ${row.name}`, seat: inRow(row) }))),
    ...(boxes.length ? [{ name: "Couple box", seat: inRow(boxes[0]) }] : []),
  ];
}

/**
 * The hall of the chosen cinema on the front page: what you see, and where you would sit. It
 * shows by itself how it works, until somebody takes over.
 */
export function SeatPreview({ film }: { film: Film }) {
  const { halls } = useCinema();
  const hall = halls[0];
  const layout = hall ? layoutOf(hall.plan) : MEASURED;
  return <Preview key={hall?.id} film={film} layout={layout} />;
}

function Preview({ film, layout }: { film: Film; layout: Layout }) {
  const places = useMemo(() => placesOf(layout), [layout]);
  const [seat, setSeat] = useState(places[places.length > 2 ? 1 : 0].seat);
  const [taken, setTaken] = useState(false);
  // The hall is built when somebody comes close, and rests when they have left.
  const box = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const [here, setHere] = useState(false);
  useEffect(() => {
    const close = new IntersectionObserver(
      ([entry]) => entry.isIntersecting && setNear(true),
      { rootMargin: "500px 0px" },
    );
    const inside = new IntersectionObserver(([entry]) => setHere(entry.isIntersecting), {
      threshold: 0.45,
    });
    close.observe(box.current!);
    inside.observe(box.current!);
    return () => {
      close.disconnect();
      inside.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!here || taken || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setInterval(
      () =>
        setSeat((now) => {
          const at = places.findIndex((place) => place.seat === now);
          return places[(at + 1) % places.length].seat;
        }),
      3200,
    );
    return () => clearInterval(timer);
  }, [here, taken, places]);

  const take = (wanted: Seat) => {
    setTaken(true);
    setSeat(wanted);
  };
  const view = viewFrom(seat, layout.screen);
  return (
    <div
      ref={box}
      onPointerDown={() => setTaken(true)}
      className="bg-panel mt-8 grid overflow-hidden rounded-3xl md:mt-10 lg:grid-cols-[1.55fr_1fr]"
      style={{ "--accent": film.accent } as React.CSSProperties}
    >
      <div className="bg-night relative h-[54vw] max-h-[26rem] min-h-48 has-data-big:z-[60] lg:h-auto lg:max-h-none">
        {near && (
          <HallView
            film={film}
            layout={layout}
            seat={seat}
            taken={nobody}
            className="h-full"
          >
            <p className="leading-tight">
              <span className="font-display block text-3xl font-bold md:text-4xl">
                {seat.id}
              </span>
              <span className="text-soft block text-[15px]">
                {view.label}, {Math.round(view.distance)} m away
              </span>
            </p>
          </HallView>
        )}
      </div>
      <div className="flex flex-col gap-4 p-4 pb-5 md:gap-5 md:p-7">
        <div
          role="group"
          aria-label="Place in the hall"
          className="bg-raised flex rounded-2xl p-1"
        >
          {places.map((place) => (
            <button
              key={place.name}
              type="button"
              aria-pressed={place.seat === seat}
              onClick={() => take(place.seat)}
              className="text-soft hover:text-text aria-pressed:bg-text aria-pressed:text-night min-h-12 min-w-0 flex-1 rounded-xl px-1 text-[13px] leading-tight font-medium transition-colors sm:text-[14.5px]"
            >
              {place.name}
            </button>
          ))}
        </div>
        <div className="mx-auto w-full max-w-md" style={{ aspectRatio: shapeOf(layout) }}>
          {near && (
            <SeatMap
              plain
              layout={layout}
              taken={nobody}
              chosen={
                seat.box ? layout.seats.filter(({ box }) => box === seat.box) : [seat]
              }
              onTap={take}
            />
          )}
        </div>
        <p className="text-soft text-center text-[14.5px]">
          Tap any seat and see the screen from there.
        </p>
      </div>
    </div>
  );
}
