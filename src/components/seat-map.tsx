"use client";

import { ZoomIn, ZoomOut } from "lucide-react";
import { memo, useEffect, useMemo, useRef, useState } from "react";
import { viewFrom, type Layout, type Seat } from "@/hall/layout";

/**
 * The hall from above. Every seat is where it is in the building; only the empty floor in
 * front of the first row is shorter, because nobody can sit there.
 */
function measure({ rows, room }: Layout) {
  const x0 = -room.wall - 0.05;
  const width = -2 * x0;
  const depth = (z: number) => 1.72 + (z - rows[0].z) * 0.82;
  const height = depth(rows[rows.length - 1].z + 0.5);
  return {
    x0,
    width,
    height,
    depth,
    left: (x: number) => ((x - x0) / width) * 100,
    top: (z: number) => (depth(z) / height) * 100,
  };
}

/** Width of the map divided by its height. */
export function shapeOf(layout: Layout) {
  const { width, height } = measure(layout);
  return width / height;
}

const words = { free: "free", taken: "taken", yours: "yours" } as const;
type State = keyof typeof words;

const Place = memo(function Place({
  seat,
  kind,
  left,
  top,
  state,
  first,
}: {
  seat: Seat;
  /** "best view", for people who listen to the map. */
  kind: string;
  left: number;
  top: number;
  state: State;
  first: boolean;
}) {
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
      data-box={seat.side}
      style={{ left: `${left}%`, top: `${top}%` }}
    >
      {seat.number}
    </button>
  );
});

/** From a seat to both ends of the screen. It swings to the next seat where the browser can do that. */
const Beam = ({ d }: { d: string }) => (
  <path
    d={d}
    style={{ d: `path("${d}")` } as React.CSSProperties}
    fill="var(--color-glow)"
    fillOpacity=".24"
    className="ease-soft transition-[d] duration-1000"
  />
);

interface Props {
  layout: Layout;
  taken: ReadonlySet<string>;
  chosen: readonly Seat[];
  onTap: (seat: Seat) => void;
  /** To look around, and not to buy: shows what the seat sees instead of the way to zoom. */
  plain?: boolean;
}

export function SeatMap({ layout, taken, chosen, onTap, plain }: Props) {
  const { x0, width, height, depth, left, top } = useMemo(
    () => measure(layout),
    [layout],
  );
  const kinds = useMemo(
    () =>
      layout.seats.map((seat) =>
        seat.box
          ? `couple box ${seat.box}`
          : viewFrom(seat, layout.screen).label.toLowerCase(),
      ),
    [layout],
  );
  const [zoom, setZoom] = useState(false);
  const frame = useRef<HTMLDivElement>(null);
  const yours = new Set(chosen.map((seat) => seat.id));
  const focus = chosen[0]?.id ?? layout.seats[layout.seats.length >> 1].id;

  useEffect(() => {
    const box = frame.current;
    if (!box || !zoom) return;
    const seat = layout.byId.get(focus)!;
    box.scrollLeft = (left(seat.x) / 100) * box.scrollWidth - box.clientWidth / 2;
    // Only when the zoom changes: moving the map under a finger is confusing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoom]);

  const middle = chosen.reduce((sum, { x }) => sum + x / chosen.length, 0);
  const beam = `M${middle} ${depth(chosen[0]?.z ?? 0) - 0.2}L${-layout.screen.width / 2} 0.62Q0 0.1 ${layout.screen.width / 2} 0.62Z`;

  /** A finger covers three seats on a phone. The one closest to its middle is meant. */
  function nearest(event: React.MouseEvent<HTMLDivElement>): Seat | undefined {
    if (event.detail === 0)
      return layout.byId.get((event.target as HTMLElement).dataset.seat ?? "");
    const box = event.currentTarget.getBoundingClientRect();
    const x = x0 + ((event.clientX - box.left) / box.width) * width;
    const y = ((event.clientY - box.top) / box.height) * height;
    let best: Seat | undefined;
    let closest = 0.95;
    for (const seat of layout.seats) {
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
    const from = layout.byId.get((event.target as HTMLElement).dataset.seat ?? "");
    if (!way || !from) return;
    event.preventDefault();
    let best: Seat | undefined;
    let closest = Infinity;
    for (const seat of layout.seats) {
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
          className="seat-map relative mx-auto cursor-pointer select-none [--finger:1] pointer-fine:[--finger:0]"
          style={
            {
              // Large halls are wider than a phone, and a finger pushes them to the side. With a
              // mouse that is not possible, so everything fits.
              width: zoom
                ? `max(210%, ${Math.round(width * 50)}px)`
                : `max(100%, calc(var(--finger) * ${Math.round(width * 22)}px))`,
              aspectRatio: `${width} / ${height}`,
              // One metre of the hall, for the size of the seats.
              "--m": `${100 / width}cqw`,
              "--box": layout.plan.model === "measured" ? 0.581 : 0.5,
            } as React.CSSProperties
          }
        >
          <svg
            viewBox={`${x0} 0 ${width} ${height}`}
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
              d={`M${-layout.screen.width / 2} .62Q0 .1 ${layout.screen.width / 2} .62L${-x0} 5H${x0}Z`}
              fill="url(#light)"
            />
            {plain && chosen[0] && <Beam d={beam} />}
            <path
              d={`M${-layout.screen.width / 2} .62Q0 .1 ${layout.screen.width / 2} .62`}
              stroke="var(--accent)"
              strokeWidth=".13"
              strokeLinecap="round"
              fill="none"
            />
            <text y=".98" textAnchor="middle" fill="#fff" fillOpacity=".6" fontSize=".42">
              Screen
            </text>
          </svg>
          {layout.rows.map(({ name, label, z }) => (
            // Row letters stand in the aisle, where everybody walks along them.
            <span
              key={name}
              aria-hidden
              className="seat-row"
              style={{ left: `${left(label)}%`, top: `${top(z)}%` }}
            >
              {name}
            </span>
          ))}
          {layout.seats.map((seat, i) => (
            <Place
              key={seat.id}
              seat={seat}
              kind={kinds[i]}
              left={left(seat.x)}
              top={top(seat.z)}
              state={yours.has(seat.id) ? "yours" : taken.has(seat.id) ? "taken" : "free"}
              first={seat.id === focus}
            />
          ))}
        </div>
      </div>
      {!plain && (
        <button
          type="button"
          onClick={() => setZoom(!zoom)}
          aria-pressed={zoom}
          aria-label={zoom ? "Show the whole hall" : "Make the seats larger"}
          className="bg-raised text-soft hover:text-text absolute -top-1.5 right-0 grid size-10 place-content-center rounded-full lg:hidden"
        >
          {zoom ? <ZoomOut className="size-5" /> : <ZoomIn className="size-5" />}
        </button>
      )}
    </div>
  );
}

export function Legend({ boxes }: { boxes: boolean }) {
  return (
    <ul className="text-soft flex flex-wrap justify-center gap-x-5 gap-y-1.5 text-[13px]">
      {(["free", "yours", "taken", ...(boxes ? (["box"] as const) : [])] as const).map(
        (state) => (
          <li key={state} className="flex items-center gap-2">
            <span
              aria-hidden
              className="seat-sample"
              data-state={state === "box" ? "free" : state}
              data-box={state === "box" ? "" : undefined}
            />
            {{ free: "Free", yours: "Yours", taken: "Taken", box: "Couple box" }[state]}
          </li>
        ),
      )}
    </ul>
  );
}
