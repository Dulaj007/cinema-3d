import type { Prices } from "../db/schema";
import { viewFrom, type Layout, type Seat } from "../hall/layout";

/** People per booking. */
export const MAX_PARTY = 8;

export interface Party {
  adults: number;
  children: number;
}

export const people = (party: Party) => party.adults + party.children;

/** Changes the number of people, but keeps at least one adult and at most a full booking. */
export function change(party: Party, who: keyof Party, by: number): Party {
  const next = { ...party, [who]: party[who] + by };
  return next.adults < 1 || next.children < 0 || people(next) > MAX_PARTY ? party : next;
}

type Stretch = { row: string; places: Seat[][] };
const known = new WeakMap<Layout, Stretch[]>();

/** Places that belong together: a stretch of seats, or the couple boxes of a row in pairs. */
function stretchesOf(layout: Layout): Stretch[] {
  const before = known.get(layout);
  if (before) return before;
  const boxes = new Map<string, Seat[][]>();
  const stretches: Stretch[] = [];
  for (const block of layout.blocks) {
    const [{ row, kind }] = block;
    if (kind === "seat") stretches.push({ row, places: block.map((seat) => [seat]) });
    else if (boxes.has(row)) boxes.get(row)!.push([...block]);
    else {
      boxes.set(row, [[...block]]);
      stretches.push({ row, places: boxes.get(row)! });
    }
  }
  known.set(layout, stretches);
  return stretches;
}

const size = (party: Party, kind: Seat["kind"]) =>
  kind === "box" ? Math.ceil(people(party) / 2) : people(party);

/** The free group of `count` places next to each other that `judge` likes most. */
function best(
  count: number,
  taken: ReadonlySet<string>,
  judge: (seats: Seat[]) => number,
  rows: Stretch[],
): Seat[] {
  const free = (place?: Seat[]) => place?.every((seat) => !taken.has(seat.id)) ?? false;
  let winner: Seat[] = [];
  let highest = -Infinity;
  for (const { places } of rows)
    for (let i = 0; i + count <= places.length; i++) {
      const group = places.slice(i, i + count);
      if (!group.every(free)) continue;
      // A single empty seat between two groups is hard to sell.
      const left = free(places[i - 1]) && !free(places[i - 2]);
      const right = free(places[i + count]) && !free(places[i + count + 1]);
      const score = judge(group.flat()) - (Number(left) + Number(right)) * 0.06;
      if (score > highest) [winner, highest] = [group.flat(), score];
    }
  return winner;
}

const mean = (numbers: number[]) =>
  numbers.reduce((sum, n) => sum + n, 0) / numbers.length;
const middle = (seats: Seat[]) => mean(seats.map((seat) => seat.x));

/** The best seats that are left. A group that is too large for any row gets as many as fit. */
export function together(
  party: Party,
  taken: ReadonlySet<string>,
  layout: Layout,
): Seat[] {
  const all = stretchesOf(layout);
  const single = all.filter(({ places }) => places[0].length === 1);
  // A lounge has nothing but couple boxes.
  const rows = single.length ? single : all;
  for (let count = size(party, single.length ? "seat" : "box"); count > 0; count--) {
    const seats = best(
      count,
      taken,
      (group) => mean(group.map((seat) => viewFrom(seat, layout.screen).score)),
      rows,
    );
    if (seats.length) return seats;
  }
  return [];
}

/** Seats around one that somebody has tapped. That one is always part of it. */
export function around(
  at: Seat,
  party: Party,
  taken: ReadonlySet<string>,
  layout: Layout,
): Seat[] {
  const rows = stretchesOf(layout).filter(({ row }) => row === at.row);
  for (let count = size(party, at.kind); count > 0; count--) {
    const seats = best(
      count,
      taken,
      (group) => (group.includes(at) ? -Math.abs(middle(group) - at.x) : -Infinity),
      rows,
    );
    if (seats.length) return seats;
  }
  return [];
}

/**
 * What a tap on the map does:
 * on one of your seats it gives that seat back, on another seat it fills up the group, and once
 * everybody has a seat it moves the whole group.
 */
export function tap(
  seat: Seat,
  chosen: readonly Seat[],
  party: Party,
  taken: ReadonlySet<string>,
  layout: Layout,
): Seat[] {
  if (taken.has(seat.id)) return [...chosen];
  if (chosen.includes(seat))
    return chosen.filter(
      (other) => other !== seat && (!seat.box || other.box !== seat.box),
    );
  const same = chosen.length > 0 && chosen[0].kind === seat.kind;
  const missing = size(party, seat.kind) * (seat.kind === "box" ? 2 : 1) - chosen.length;
  if (!same || missing <= 0) return around(seat, party, taken, layout);
  const busy = new Set([...taken, ...chosen.map((other) => other.id)]);
  return [
    ...chosen,
    ...around(seat, { adults: missing, children: 0 }, busy, layout),
  ].sort((a, b) => a.z - b.z || a.x - b.x);
}

/** Everybody has a seat. */
export const complete = (chosen: readonly Seat[], party: Party) =>
  chosen.length >= people(party);

/** One line of a bill. Without a kind it is about seats. */
export interface Line {
  label: string;
  count: number;
  amount: number;
  kind?: "food" | "offer";
}

/** "2 adults", "1 Salted popcorn", "Cheap Tuesday". */
export const lineName = ({ label, count, kind }: Line) =>
  kind === "offer" ? label : `${count} ${kind ? label : label.toLowerCase()}`;

/** What it costs, line by line. In a couple box children cost the same as adults. */
export function bill(
  chosen: readonly Seat[],
  party: Party,
  prices: Prices,
): { lines: Line[]; total: number } {
  const boxes = chosen.filter((seat) => seat.box).length / 2;
  const lines: Line[] = boxes
    ? [
        {
          label: boxes === 1 ? "Couple box" : "Couple boxes",
          count: boxes,
          amount: boxes * prices.box,
        },
      ]
    : [
        {
          label: party.adults === 1 ? "Adult" : "Adults",
          count: party.adults,
          amount: party.adults * prices.adult,
        },
        {
          label: party.children === 1 ? "Child" : "Children",
          count: party.children,
          amount: party.children * prices.child,
        },
      ].filter((line) => line.count);
  return { lines, total: lines.reduce((sum, line) => sum + line.amount, 0) };
}

/** "F12" in two parts. Large halls have rows like "AB". */
const split = (id: string) => {
  const [, row, number] = id.match(/^(\D+)(\d+)$/) ?? [id, id, "0"];
  return { id, row, number: Number(number) };
};

/** "F11 to F14", or "F11, F12 and G3". */
export function seatNames(chosen: readonly { id: string }[]): string {
  const seats = chosen
    .map(({ id }) => split(id))
    .sort(
      (a, b) =>
        a.row.length - b.row.length || a.row.localeCompare(b.row) || a.number - b.number,
    );
  const [first, last] = [seats[0], seats[seats.length - 1]];
  if (
    seats.length > 2 &&
    seats.every(({ row }) => row === first.row) &&
    last.number - first.number === seats.length - 1
  )
    return `${first.id} to ${last.id}`;
  const ids = seats.map(({ id }) => id);
  return ids.length < 2
    ? ids.join("")
    : `${ids.slice(0, -1).join(", ")} and ${ids[ids.length - 1]}`;
}
