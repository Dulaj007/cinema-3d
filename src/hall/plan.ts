/**
 * Halls that somebody draws in the admin panel: rows of cells, one cell is as wide as a seat.
 * Everything else, from the height of the ceiling to the stairs in the aisles, follows from that.
 */
import type { Room, Seat, SeatKind, Screen } from "./layout";

export interface BuiltRow {
  name: string;
  kind: SeatKind;
  /** One sign per cell, from left to right: "x" is a seat, "." is empty floor. */
  cells: string;
}

export interface BuiltPlan {
  model: "built";
  /** Front to back. */
  rows: BuiltRow[];
  /** Side of seat number 1 for somebody who looks at the screen. */
  first: "left" | "right";
  /** Width of the picture in metres, and width divided by height. */
  screen: number;
  shape: number;
  /** From the screen to the first row, from row to row, and one step up, in metres. */
  front: number;
  pitch: number;
  rise: number;
  /** Every second row stands half a seat to the side, so that nobody sits right behind anybody. */
  shifted: boolean;
}

export const CELL = 0.56;
/** What fits into a building, and into a phone. */
export const LIMITS = {
  rows: 30,
  cells: 44,
  seats: 700,
  screen: [3, 26],
  shape: [1.33, 2.76],
  front: [2, 15],
  pitch: [0.85, 2],
  rise: [0, 0.5],
} as const;
/** Couple boxes need room for the wall in front and for the legs. */
const BOX_PITCH = 1.5;
const BOX_RISE = 0.2;

const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
/** A to Z, then AA, AB and so on. */
export const rowName = (n: number): string =>
  n < 26 ? letters[n] : rowName(Math.floor(n / 26) - 1) + letters[n % 26];

/** A simple hall to start from. */
export function blank({
  rows,
  seats,
  aisles,
  boxes,
}: {
  rows: number;
  /** In every row. */
  seats: number;
  /** None, one in the middle, or two. */
  aisles: 0 | 1 | 2;
  /** Rows with couple boxes at the back. */
  boxes: number;
}): BuiltPlan {
  const gap = "..";
  const part =
    aisles === 2 ? [Math.round(seats / 4)] : aisles === 1 ? [Math.floor(seats / 2)] : [];
  const cells =
    aisles === 2
      ? [part[0], seats - 2 * part[0], part[0]].map((n) => "x".repeat(n)).join(gap)
      : aisles === 1
        ? [part[0], seats - part[0]].map((n) => "x".repeat(n)).join(gap)
        : "x".repeat(seats);
  const width = cells.length * CELL;
  return {
    model: "built",
    // Row A is at the back in most halls, and so are the best seats.
    rows: Array.from({ length: rows + boxes }, (_, i) => ({
      name: rowName(rows + boxes - 1 - i),
      kind: i < rows ? "seat" : "box",
      cells: i < rows ? cells : pairsOnly(cells),
    })),
    first: "left",
    screen: Math.min(LIMITS.screen[1], Math.max(4, Math.round(width * 8) / 10)),
    shape: 2.39,
    front: Math.max(3.5, Math.round(width * 4) / 10),
    pitch: 1.1,
    rise: 0.15,
    shifted: false,
  };
}

/** Takes a seat out where somebody would sit in a couple box alone. */
export const pairsOnly = (cells: string) =>
  cells.replace(/x+/g, (run) => (run.length % 2 ? run.slice(1) + "." : run));

/** Puts a seat into a row or takes it away. Couple boxes come and go as pairs. */
function put(row: BuiltRow, n: number, sign: "x" | "."): BuiltRow {
  const { kind, cells } = row;
  if (n >= cells.length || cells[n] === sign) return row;
  const change = (from: number, count: number) => ({
    ...row,
    cells: cells.slice(0, from) + sign.repeat(count) + cells.slice(from + count),
  });
  if (kind === "seat") return change(n, 1);
  if (sign === "x") {
    if (cells[n + 1] === ".") return change(n, 2);
    return cells[n - 1] === "." ? change(n - 1, 2) : row;
  }
  let start = n;
  while (cells[start - 1] === "x") start--;
  return change(n - ((n - start) % 2), 2);
}

/** Draws a line from one place to another. A fast mouse only tells where it is now and then. */
export function draw(
  rows: BuiltRow[],
  from: [row: number, place: number],
  to: [row: number, place: number],
  sign: "x" | ".",
): BuiltRow[] {
  const drawn = [...rows];
  const steps = Math.max(1, Math.abs(to[0] - from[0]), Math.abs(to[1] - from[1]));
  for (let k = 0; k <= steps; k++) {
    const [i, n] = [0, 1].map((at) =>
      Math.round(from[at] + ((to[at] - from[at]) * k) / steps),
    );
    drawn[i] = put(drawn[i], n, sign);
  }
  return drawn;
}

/** Reads a plan from outside. Undefined when it is not one. */
export function readPlan(value: unknown): BuiltPlan | undefined {
  const plan = value as BuiltPlan;
  if (plan?.model !== "built" || !Array.isArray(plan.rows)) return undefined;
  const number = (key: "screen" | "shape" | "front" | "pitch" | "rise") => {
    const [least, most] = LIMITS[key];
    const n = Number(plan[key]);
    return Number.isFinite(n) ? Math.min(most, Math.max(least, n)) : least;
  };
  const names = new Set<string>();
  const rows: BuiltRow[] = [];
  for (const row of plan.rows.slice(0, LIMITS.rows)) {
    const name = String(row?.name ?? "")
      .toUpperCase()
      .replace(/[^A-Z]/g, "")
      .slice(0, 2);
    const kind = row?.kind === "box" ? "box" : "seat";
    const cells = String(row?.cells ?? "")
      .replace(/[^x]/g, ".")
      .slice(0, LIMITS.cells);
    if (!name || names.has(name)) return undefined;
    names.add(name);
    rows.push({ name, kind, cells: kind === "box" ? pairsOnly(cells) : cells });
  }
  const seats = rows.reduce((sum, row) => sum + row.cells.replaceAll(".", "").length, 0);
  if (!seats || seats > LIMITS.seats) return undefined;
  return {
    model: "built",
    rows,
    first: plan.first === "right" ? "right" : "left",
    screen: number("screen"),
    shape: number("shape"),
    front: number("front"),
    pitch: number("pitch"),
    rise: number("rise"),
    shifted: plan.shifted === true,
  };
}

const round = (n: number) => Math.round(n * 1000) / 1000;

/** Everything about a built hall: seats, screen and the room around them. */
export function build(plan: BuiltPlan): {
  seats: Seat[];
  screen: Screen;
  room: Room;
  /** Where the letters of the rows stand on a map. */
  label: number;
} {
  const columns = Math.max(...plan.rows.map((row) => row.cells.length));
  const shift = plan.shifted ? CELL / 4 : 0;
  const half = (columns * CELL) / 2 + shift;
  const height = plan.screen / plan.shape;
  const bottom = 1.5;
  const screen: Screen = {
    width: round(plan.screen),
    height: round(height),
    bottom,
    top: round(bottom + height),
    curve: round(plan.screen * 0.045),
  };

  const seats: Seat[] = [];
  const steps: Room["steps"] = [];
  let y = 0;
  let z = plan.front + 0.55;
  let edge = 0.9;
  plan.rows.forEach((row, i) => {
    const box = row.kind === "box";
    if (i) {
      const wide = box || plan.rows[i - 1].kind === "box";
      z += wide ? Math.max(plan.pitch, BOX_PITCH) : plan.pitch;
      y += box ? Math.max(plan.rise, BOX_RISE) : plan.rise;
    }
    const end = z + (box ? 0.15 : 0.12);
    steps.push({ from: round(edge), to: round(end), y: round(y), row: row.name });
    edge = end;
    // Rows that are shorter than others stand in the middle.
    const left =
      -(row.cells.length * CELL) / 2 + (box ? 0 : i % 2 ? shift : -shift) + CELL / 2;
    const taken = [...row.cells].flatMap((cell, n) => (cell === "x" ? [n] : []));
    const numberOf = (k: number) => (plan.first === "left" ? k + 1 : taken.length - k);
    taken.forEach((cell, k) => {
      const number = numberOf(k);
      const other = numberOf(k % 2 ? k - 1 : k + 1);
      seats.push({
        id: row.name + number,
        row: row.name,
        number,
        kind: row.kind,
        ...(box && {
          side: k % 2 ? ("right" as const) : ("left" as const),
          box: `${row.name}${Math.min(number, other)}-${Math.max(number, other)}`,
        }),
        // Two people in a box sit closer together than people in different boxes.
        x: round(left + cell * CELL + (box ? (k % 2 ? -0.03 : 0.03) : 0)),
        y: round(y),
        z: round(z),
      });
    });
  });

  const wall = round(Math.max(half + 0.45, plan.screen / 2 + 0.6));
  const back = round(z + 1.6);
  steps[steps.length - 1].to = back;
  const room: Room = {
    wall,
    pillar: round(wall - 0.32),
    ceiling: round(Math.max(5.2, screen.top + 0.8, y + 3.1)),
    front: round(-screen.curve - 0.4),
    back,
    stage: { height: 0.27, edge: 0.9 },
    pillars: Array.from(
      { length: Math.max(1, Math.floor((back - 3.8 - 0.8) / 3.04) + 1) },
      (_, n) => round(3.8 + 3.04 * n),
    ),
    steps,
    aisles: aislesOf(seats, wall),
  };
  const widest = room.aisles
    .filter(([from, to]) => from > -wall && to < wall)
    .sort((a, b) => b[1] - b[0] - (a[1] - a[0]))[0];
  return {
    seats,
    screen,
    room,
    label: round(widest ? (widest[0] + widest[1]) / 2 : -half - 0.2),
  };
}

/** Strips from the front to the back without a single seat. */
function aislesOf(seats: Seat[], wall: number): [number, number][] {
  const taken = seats
    .map(({ x }) => [x - CELL / 2, x + CELL / 2])
    .sort((a, b) => a[0] - b[0]);
  const free: [number, number][] = [];
  let at = -wall;
  for (const [from, to] of taken) {
    if (from - at > 0.4) free.push([round(at), round(from)]);
    at = Math.max(at, to);
  }
  if (wall - at > 0.4) free.push([round(at), wall]);
  return free;
}
