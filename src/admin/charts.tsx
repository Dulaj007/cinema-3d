"use client";

import { useId, useRef, useState } from "react";
import { STEP_NAMES, worst } from "@/lib/steps";
import { monthDay, weekday } from "@/lib/time";

const NAMES = Object.values(STEP_NAMES);
const share = (part: number, whole: number) =>
  whole ? `${Math.round((part / whole) * 100)}%` : "0%";
const say = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, ",");
const people = (n: number) => `${say(n)} ${n === 1 ? "person" : "people"}`;

/** The same numbers as a table, for people who cannot see the picture or want to copy it. */
const Table = ({ head, rows }: { head: string[]; rows: (string | number)[][] }) => (
  <details className="mt-5">
    <summary className="text-soft hover:text-text w-fit cursor-pointer py-1.5 text-[14px]">
      As a table
    </summary>
    <div className="mt-2 max-h-80 overflow-auto">
      <table className="w-full text-[15px] tabular-nums">
        <thead>
          <tr>
            {head.map((name, i) => (
              <th
                key={name}
                scope="col"
                className={`text-faint py-1.5 font-medium ${i ? "text-right" : "text-left"}`}
              >
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-line divide-y">
          {rows.map(([name, ...cells]) => (
            <tr key={name}>
              <th scope="row" className="py-1.5 text-left font-normal">
                {name}
              </th>
              {cells.map((cell, i) => (
                <td key={i} className="py-1.5 text-right">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </details>
);

/** From the first look to the ticket. Every bar is a part of the one on top. */
export function Ladder({ people: steps }: { people: number[] }) {
  const [over, setOver] = useState<number>();
  const first = steps[0];
  const stop = worst(steps);
  const rows = NAMES.map((name, i) => ({
    name,
    n: steps[i],
    lost: i ? steps[i - 1] - steps[i] : 0,
  }));
  return (
    <figure>
      <ol className="grid gap-1">
        {rows.map(({ name, n, lost }, i) => (
          <li
            key={name}
            tabIndex={0}
            onPointerEnter={() => setOver(i)}
            onPointerLeave={() => setOver(undefined)}
            onFocus={() => setOver(i)}
            onBlur={() => setOver(undefined)}
            className="relative grid items-center gap-x-4 gap-y-1 rounded-lg py-2 outline-offset-4 sm:grid-cols-[9.5rem_1fr]"
          >
            <span className="text-soft text-[15px]">{name}</span>
            <span className="flex items-center gap-3">
              <span className="h-5 min-w-0 flex-1">
                <span
                  className={`bg-chart block h-full min-w-0.5 rounded-r-[4px] transition-[width,filter] duration-500 ${over === i ? "brightness-115" : ""}`}
                  style={{ width: `${first ? (n / first) * 100 : 0}%` }}
                />
              </span>
              <span className="w-12 shrink-0 text-right font-semibold tabular-nums">
                {say(n)}
              </span>
            </span>
            {over === i && i > 0 && (
              <span className="bg-night border-strong pointer-events-none absolute right-16 bottom-full z-10 rounded-xl border px-3.5 py-2 text-[14px] shadow-xl">
                <strong className="font-semibold">{share(n, first)}</strong>
                <span className="text-soft"> of all who looked</span>
                <span className="block">
                  <strong className="font-semibold">{say(lost)}</strong>
                  <span className="text-soft"> went no further than the step before</span>
                </span>
              </span>
            )}
          </li>
        ))}
      </ol>
      {stop && (
        <figcaption className="border-line mt-4 border-t pt-4 text-[16px] leading-relaxed">
          {people(stop.lost)} stopped after “{NAMES[stop.at].toLowerCase()}”. That is
          where most of them leave.
        </figcaption>
      )}
      <Table
        head={["Step", "People", "Of all", "Left before it"]}
        rows={rows.map(({ name, n, lost }) => [name, say(n), share(n, first), say(lost)])}
      />
    </figure>
  );
}

/** A clean top for the axis: 7 becomes 8, 43 becomes 50. */
function top(most: number) {
  const size = 10 ** Math.floor(Math.log10(Math.max(most, 1)));
  return Math.max(
    4,
    [1, 2, 4, 5, 8, 10].map((n) => n * size).find((n) => n >= most) ?? most,
  );
}

/** People per day. The line follows the finger. */
export function Trend({ days }: { days: { day: string; n: number }[] }) {
  const id = useId();
  const plot = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState<number>();
  const high = top(Math.max(...days.map(({ n }) => n)));
  const x = (i: number) => (i / (days.length - 1)) * 100;
  const y = (n: number) => 100 - (n / high) * 100;
  const line = days.map(({ n }, i) => `${i ? "L" : "M"}${x(i)} ${y(n)}`).join("");
  const near = (event: React.PointerEvent) => {
    const { left, width } = plot.current!.getBoundingClientRect();
    const i = Math.round(((event.clientX - left) / width) * (days.length - 1));
    setAt(Math.min(days.length - 1, Math.max(0, i)));
  };
  const shown = at === undefined ? undefined : days[at];
  return (
    <figure>
      <div className="flex gap-3">
        <div aria-hidden className="text-faint relative h-52 w-8 text-right text-[13px]">
          {[high, high / 2, 0].map((n) => (
            <span
              key={n}
              className="absolute right-0 -translate-y-1/2 tabular-nums"
              style={{ top: `${y(n)}%` }}
            >
              {say(n)}
            </span>
          ))}
        </div>
        <div
          ref={plot}
          role="img"
          tabIndex={0}
          aria-label={`People per day, ${days.length} days. The most on one day: ${Math.max(...days.map(({ n }) => n))}.`}
          onPointerMove={near}
          onPointerDown={near}
          onPointerLeave={() => setAt(undefined)}
          onBlur={() => setAt(undefined)}
          onKeyDown={(event) => {
            const by = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
            if (!by) return;
            event.preventDefault();
            setAt(Math.min(days.length - 1, Math.max(0, (at ?? days.length) + by)));
          }}
          className="relative h-52 flex-1 touch-pan-y"
        >
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="absolute inset-0 size-full overflow-visible"
            aria-hidden
          >
            <defs>
              <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="var(--color-chart)" stopOpacity="0.16" />
                <stop offset="1" stopColor="var(--color-chart)" stopOpacity="0.03" />
              </linearGradient>
            </defs>
            {[0, 50, 100].map((height) => (
              <line
                key={height}
                x1="0"
                x2="100"
                y1={height}
                y2={height}
                stroke="var(--color-line)"
                vectorEffect="non-scaling-stroke"
              />
            ))}
            <path d={`${line}L100 100L0 100Z`} fill={`url(#${id})`} />
            <path
              d={line}
              fill="none"
              stroke="var(--color-chart)"
              strokeWidth="2"
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          {shown && at !== undefined && (
            <>
              <span
                className="bg-strong absolute inset-y-0 w-px"
                style={{ left: `${x(at)}%` }}
              />
              <span
                className="bg-chart outline-panel absolute size-2.5 -translate-1/2 rounded-full outline-2"
                style={{ left: `${x(at)}%`, top: `${y(shown.n)}%` }}
              />
              <span
                role="status"
                className="bg-night border-strong pointer-events-none absolute -top-2 z-10 rounded-xl border px-3.5 py-2 text-[14px] whitespace-nowrap shadow-xl"
                style={
                  at > days.length / 2
                    ? { right: `calc(${100 - x(at)}% + 0.75rem)` }
                    : { left: `calc(${x(at)}% + 0.75rem)` }
                }
              >
                <strong className="font-semibold">{people(shown.n)}</strong>
                <span className="text-soft block">
                  {weekday(shown.day)}, {monthDay(shown.day)}
                </span>
              </span>
            </>
          )}
        </div>
      </div>
      <div
        aria-hidden
        className="text-faint mt-2 ml-11 flex justify-between text-[13px] tabular-nums"
      >
        {[0, Math.floor((days.length - 1) / 2), days.length - 1].map((i) => (
          <span key={i}>{monthDay(days[i].day, true)}</span>
        ))}
      </div>
      <Table
        head={["Day", "People"]}
        rows={[...days]
          .reverse()
          .map(({ day, n }) => [`${weekday(day, true)} ${monthDay(day)}`, say(n)])}
      />
    </figure>
  );
}
