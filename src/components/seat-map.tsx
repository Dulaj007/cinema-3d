"use client";

import { ZoomIn, ZoomOut } from "lucide-react";
import { memo, useEffect, useRef, useState } from "react";
import {
  BOX_ROWS,
  SCREEN,
  SEATS,
  SEAT_BY_ID,
  SEAT_ROWS,
  viewFrom,
  type Seat,
} from "@/hall/layout";

/**
 * The hall from above. Every seat is where it is in the building; only the empty floor in
 * front of the first row is shorter, because nobody can sit there.
 */
const X0 = -6.72;
const WIDTH = 13.44;
const FIRST = SEATS[0].z;
const depth = (z: number) => 1.72 + (z - FIRST) * 0.82;
const HEIGHT = depth(19.15);
const left = (x: number) => ((x - X0) / WIDTH) * 100;
const top = (z: number) => (depth(z) / HEIGHT) * 100;

const words = { free: "free", taken: "taken", yours: "yours" } as const;
type State = keyof typeof words;

const Place = memo(function Place({
  seat,
  state,
  first,
}: {
  seat: Seat;
  state: State;
  first: boolean;
}) {
  const kind = seat.box ? `couple box ${seat.box}` : viewFrom(seat).label.toLowerCase();
  return (
    <button
      type="button"
      data-seat={seat.id}
      data-state={state}
      tabIndex={first ? 0 : -1}
      aria-pressed={state === "yours"}
      aria-disabled={state === "taken" || undefined}
      aria-label={`${seat.id}, ${words[state]}, ${kind}`}
      className="seat"
      data-box={seat.box ? (seat.number % 2 ? "right" : "left") : undefined}
      style={{ left: `${left(seat.x)}%`, top: `${top(seat.z)}%` }}
    >
      {seat.number}
    </button>
  );
});

interface Props {
  taken: ReadonlySet<string>;
  chosen: readonly Seat[];
  onTap: (seat: Seat) => void;
}

export function SeatMap({ taken, chosen, onTap }: Props) {
  const [zoom, setZoom] = useState(false);
  const frame = useRef<HTMLDivElement>(null);
  const yours = new Set(chosen.map((seat) => seat.id));
  const focus = chosen[0]?.id ?? "F12";

  useEffect(() => {
    const box = frame.current;
    if (!box || !zoom) return;
    const seat = SEAT_BY_ID.get(focus)!;
    box.scrollLeft = (left(seat.x) / 100) * box.scrollWidth - box.clientWidth / 2;
    // Only when the zoom changes: moving the map under a finger is confusing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoom]);

  /** A finger covers three seats on a phone. The one closest to its middle is meant. */
  function nearest(event: React.MouseEvent<HTMLDivElement>): Seat | undefined {
    if (event.detail === 0)
      return SEAT_BY_ID.get((event.target as HTMLElement).dataset.seat ?? "");
    const box = event.currentTarget.getBoundingClientRect();
    const x = X0 + ((event.clientX - box.left) / box.width) * WIDTH;
    const y = ((event.clientY - box.top) / box.height) * HEIGHT;
    let best: Seat | undefined;
    let closest = 0.95;
    for (const seat of SEATS) {
      const away =
        Math.hypot(seat.x - x, (depth(seat.z) - y) * 0.8) +
        (taken.has(seat.id) ? 0.12 : 0);
      if (away < closest) [best, closest] = [seat, away];
    }
    return best;
  }

  function move(event: React.KeyboardEvent<HTMLDivElement>) {
    const way = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    }[event.key];
    const from = SEAT_BY_ID.get((event.target as HTMLElement).dataset.seat ?? "");
    if (!way || !from) return;
    event.preventDefault();
    let best: Seat | undefined;
    let closest = Infinity;
    for (const seat of SEATS) {
      const [dx, dz] = [seat.x - from.x, seat.z - from.z];
      const along = dx * way[0] + dz * way[1];
      const across = Math.abs(dx * way[1]) + Math.abs(dz * way[0]) * 5;
      if (along > 0.1 && along + across * 1.5 < closest)
        [best, closest] = [seat, along + across * 1.5];
    }
    event.currentTarget.querySelector<HTMLElement>(`[data-seat="${best?.id}"]`)?.focus();
  }

  return (
    <div className="relative">
      <div ref={frame} className="no-scrollbar overflow-x-auto overscroll-x-contain">
        <div
          role="group"
          aria-label="Seats. The screen is at the top."
          onClick={(event) => {
            const seat = nearest(event);
            if (seat) onTap(seat);
          }}
          onKeyDown={move}
          className="seat-map relative mx-auto cursor-pointer select-none"
          style={{ width: zoom ? "210%" : "100%", aspectRatio: `${WIDTH} / ${HEIGHT}` }}
        >
          <svg
            viewBox={`${X0} 0 ${WIDTH} ${HEIGHT}`}
            aria-hidden
            className="absolute inset-0 size-full"
          >
            <defs>
              <linearGradient id="light" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="var(--accent)" stopOpacity="0.34" />
                <stop offset="1" stopColor="var(--accent)" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path
              d={`M${-SCREEN.width / 2} .62Q0 .1 ${SCREEN.width / 2} .62L6.7 5H-6.7Z`}
              fill="url(#light)"
            />
            <path
              d={`M${-SCREEN.width / 2} .62Q0 .1 ${SCREEN.width / 2} .62`}
              stroke="var(--accent)"
              strokeWidth=".13"
              strokeLinecap="round"
              fill="none"
            />
            <text y=".98" textAnchor="middle" fill="#fff" fillOpacity=".6" fontSize=".42">
              Screen
            </text>
          </svg>
          {[...SEAT_ROWS, ...BOX_ROWS].map((row) => {
            const seat = SEATS.find((s) => s.row === row)!;
            // Row letters stand in the aisle, where everybody walks along them.
            return (
              <span
                key={row}
                aria-hidden
                className="seat-row"
                style={{
                  left: `${left(seat.kind === "box" ? 0.86 : 1.265)}%`,
                  top: `${top(seat.z)}%`,
                }}
              >
                {row}
              </span>
            );
          })}
          {SEATS.map((seat) => (
            <Place
              key={seat.id}
              seat={seat}
              state={yours.has(seat.id) ? "yours" : taken.has(seat.id) ? "taken" : "free"}
              first={seat.id === focus}
            />
          ))}
        </div>
      </div>
      <button
        type="button"
        onClick={() => setZoom(!zoom)}
        aria-pressed={zoom}
        aria-label={zoom ? "Show the whole hall" : "Make the seats larger"}
        className="bg-raised text-soft hover:text-text absolute -top-1.5 right-0 grid size-10 place-content-center rounded-full lg:hidden"
      >
        {zoom ? <ZoomOut className="size-5" /> : <ZoomIn className="size-5" />}
      </button>
    </div>
  );
}

export function Legend() {
  return (
    <ul className="text-soft flex flex-wrap justify-center gap-x-5 gap-y-1.5 text-[13px]">
      {(["free", "yours", "taken", "box"] as const).map((state) => (
        <li key={state} className="flex items-center gap-2">
          <span
            aria-hidden
            className="seat-sample"
            data-state={state === "box" ? "free" : state}
            data-box={state === "box" ? "" : undefined}
          />
          {{ free: "Free", yours: "Yours", taken: "Taken", box: "Couple box" }[state]}
        </li>
      ))}
    </ul>
  );
}
