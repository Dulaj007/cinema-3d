/**
 * Halls, in metres. A hall is kept as a short plan, and everything else follows from it: where
 * the seats are, how well somebody sees from them, and the walls around.
 *
 * x: to the right for somebody who looks at the screen, 0 is the middle of the hall
 * y: up, 0 is the floor under the first row
 * z: from the screen towards the audience
 */

import { build, type BuiltPlan } from "./plan";

export type SeatKind = "seat" | "box";

export interface Seat {
  /** "F12" */
  id: string;
  row: string;
  number: number;
  kind: SeatKind;
  x: number;
  /** Floor under the seat. */
  y: number;
  /** Rear side of the backrest, where the number is. */
  z: number;
  /** Couple boxes are sold as a whole: "B7-8". */
  box?: string;
  side?: "left" | "right";
}

export type Point = [x: number, y: number, z: number];

export interface Screen {
  width: number;
  height: number;
  bottom: number;
  top: number;
  /** How far the middle is behind the edges. */
  curve: number;
}

export interface Row {
  name: string;
  kind: SeatKind;
  y: number;
  z: number;
  /** Where the letter of the row stands on a map: in the aisle. */
  label: number;
}

/** How a hall is kept in the database: drawn in the admin panel, or measured. */
export type Plan =
  | BuiltPlan
  /** The hall of the first cinema, measured from a photograph (docs/HALL.md). */
  | { model: "measured" };

/** Walls, ceiling and floor. */
export interface Room {
  /** Faces of the pillars, and of the wall between them. */
  pillar: number;
  wall: number;
  ceiling: number;
  front: number;
  back: number;
  stage: { height: number; edge: number };
  /** Where the pillars stand. */
  pillars: number[];
  /** The floor under every row, from the front to the back. */
  steps: { from: number; to: number; y: number; row: string }[];
  /** Strips without seats, from left to right. */
  aisles: [from: number, to: number][];
}

export interface Layout {
  plan: Plan;
  /** Front row first, each row from left to right. */
  seats: readonly Seat[];
  byId: ReadonlyMap<string, Seat>;
  rows: readonly Row[];
  /** Seats in one row without an aisle or a wall between them. */
  blocks: readonly (readonly Seat[])[];
  screen: Screen;
  room: Room;
}

/*
 * The measured hall. The ceiling tiles (61 cm) give the scale, the numbers on 60 seats give the
 * position of every row.
 */
export const SCREEN: Screen = {
  width: 11.7,
  height: 5.06,
  bottom: 1.7,
  top: 6.76,
  curve: 0.6,
};
export const HALL = {
  pillar: 6.35,
  wall: 6.67,
  ceiling: 7.59,
  front: -1,
  back: 21.4,
  stage: { height: 0.27, edge: 0.9 },
};

const SEAT_PITCH = 0.56;
const ROW_PITCH = 1.053;
const ROW_RISE = 0.073;
const FIRST_ROW = 6.89;
/** Head of somebody who sits: in front of the backrest, and above the floor. */
const EYE = { forward: 0.3, up: 1.15 };

/** Front to back. */
export const SEAT_ROWS = ["K", "J", "I", "H", "G", "F", "E", "D", "C"];
export const BOX_ROWS = ["B", "A"];

/** Couple boxes: where the walls between them stand, and the two rows. */
export const BOXES = {
  left: [-6.25, -4.65, -3.07, -1.5, 0.07],
  right: [1.65, 3.2, 4.75, 6.3],
  /** Seat numbers in every box, from the left wall to the right wall. */
  numbers: [13, 11, 9, 7, 5, 3, 1],
  rows: {
    B: { wall: 15.56, floor: 1.19, seat: 17.05 },
    A: { wall: 17.2, floor: 1.59, seat: 18.65 },
  },
  wallHeight: 0.94,
};

function buildSeats(): Seat[] {
  const seats: Seat[] = [];
  SEAT_ROWS.forEach((row, i) => {
    const at = {
      row,
      kind: "seat" as const,
      y: i * ROW_RISE,
      z: FIRST_ROW + i * ROW_PITCH,
    };
    // Every second row is moved by half a seat, away from the aisle, so nobody sits right behind anybody.
    const shift = i % 2 ? SEAT_PITCH / 2 : 0;
    const last = row === "C" || row === "G" ? 21 : 20;
    for (let n = last; n >= 9; n--)
      seats.push({
        ...at,
        id: row + n,
        number: n,
        x: 0.58 - shift - (n - 9) * SEAT_PITCH,
      });
    for (let n = 8; n >= 1; n--)
      seats.push({
        ...at,
        id: row + n,
        number: n,
        x: 1.95 + shift + (8 - n) * SEAT_PITCH,
      });
  });
  const spans = [BOXES.left, BOXES.right].flatMap((walls) =>
    walls.slice(1).map((to, i) => (walls[i] + to) / 2),
  );
  for (const row of ["B", "A"] as const) {
    const { floor, seat } = BOXES.rows[row];
    BOXES.numbers.forEach((n, i) => {
      const box = `${row}${n}-${n + 1}`;
      for (const [number, side] of [
        [n + 1, -1],
        [n, 1],
      ] as const)
        seats.push({
          id: row + number,
          row,
          number,
          kind: "box",
          box,
          side: side < 0 ? "left" : "right",
          x: spans[i] + side * 0.29,
          y: floor,
          z: seat,
        });
    });
  }
  return seats.map((seat) => ({
    ...seat,
    x: round(seat.x),
    y: round(seat.y),
    z: round(seat.z),
  }));
}
const round = (n: number) => Math.round(n * 1000) / 1000;

export function eyeOf(seat: Seat): Point {
  return [seat.x, round(seat.y + EYE.up), round(seat.z - EYE.forward)];
}

export interface View {
  /** Straight line to the middle of the screen, in metres. */
  distance: number;
  /** How much of the field of view the screen fills from left to right, in degrees. */
  width: number;
  /** How far the head goes up to see the top edge, in degrees. */
  up: number;
  /** How far the seat is off the middle axis, in degrees. */
  side: number;
  /** 0 to 1. */
  score: number;
  label: "Best view" | "Good view" | "Close to the screen" | "From the side";
}

const degrees = (radians: number) => (radians * 180) / Math.PI;

/** How well somebody sees from a seat, from nothing but the angles. */
export function viewFrom(seat: Seat, screen: Screen): View {
  const [x, y, z] = eyeOf(seat);
  const half = screen.width / 2;
  const width = degrees(Math.atan((half - x) / z) + Math.atan((half + x) / z));
  const depth = z + screen.curve;
  const up = degrees(Math.atan((screen.top - y) / Math.hypot(depth, x)));
  const side = degrees(Math.atan(Math.abs(x) / depth));
  // Projectionists aim for a screen that fills 40 to 55 degrees and an upper edge below 30.
  const size = width > 52 ? (width - 52) / 45 : width < 40 ? (40 - width) / 40 : 0;
  const neck = Math.max(0, up - 27) / 22;
  const angle = Math.max(0, side - 8) / 45;
  // Among seats that are all comfortable, the one closer to the middle wins by a hair.
  const score = Math.max(0, 1 - size - neck - angle - side / 2000);
  const label =
    score > 0.82
      ? "Best view"
      : neck + size > 0.3
        ? "Close to the screen"
        : angle > 0.3
          ? "From the side"
          : "Good view";
  return {
    distance: Math.hypot(depth, x, (screen.top + screen.bottom) / 2 - y),
    width,
    up,
    side,
    score,
    label,
  };
}

/** Seats in one row without an aisle or a wall between them. */
function blocksOf(seats: readonly Seat[]): Seat[][] {
  const blocks: Seat[][] = [];
  for (const seat of seats) {
    const block = blocks.at(-1);
    const last = block?.at(-1);
    if (
      block &&
      last &&
      last.row === seat.row &&
      last.box === seat.box &&
      seat.x - last.x < SEAT_PITCH * 1.2
    )
      block.push(seat);
    else blocks.push([seat]);
  }
  return blocks;
}

function layout(
  plan: Plan,
  seats: Seat[],
  rest: Pick<Layout, "screen" | "room">,
  label: (row: string, kind: SeatKind) => number,
): Layout {
  const rows = new Map<string, Row>();
  for (const { row, kind, y, z } of seats)
    if (!rows.has(row)) rows.set(row, { name: row, kind, y, z, label: label(row, kind) });
  return {
    plan,
    seats,
    byId: new Map(seats.map((seat) => [seat.id, seat])),
    rows: [...rows.values()],
    blocks: blocksOf(seats),
    ...rest,
  };
}

const SEATS = buildSeats();
const rowAt = (row: string) => SEATS.find((seat) => seat.row === row)!;

/** The measured hall: 210 seats. */
export const MEASURED: Layout = layout(
  { model: "measured" },
  SEATS,
  {
    screen: SCREEN,
    room: {
      ...HALL,
      pillars: [0, 1, 2, 3, 4, 5].map((n) => 3.8 + 3.04 * n),
      steps: [
        ...SEAT_ROWS.map((row, i) => ({
          row,
          from: i ? rowAt(SEAT_ROWS[i - 1]).z + 0.12 : HALL.stage.edge,
          to: row === "C" ? BOXES.rows.B.wall : rowAt(row).z + 0.12,
          y: rowAt(row).y,
        })),
        {
          row: "B",
          from: BOXES.rows.B.wall,
          to: BOXES.rows.A.wall,
          y: BOXES.rows.B.floor,
        },
        { row: "A", from: BOXES.rows.A.wall, to: HALL.back, y: BOXES.rows.A.floor },
      ],
      aisles: [[0.92, 1.62]],
    },
  },
  (_, kind) => (kind === "box" ? 0.86 : 1.265),
);

const known = new WeakMap<Plan, Layout>();

/** The hall that a plan describes. */
export function layoutOf(plan: Plan): Layout {
  if (plan.model === "measured") return MEASURED;
  const before = known.get(plan);
  if (before) return before;
  const { seats, screen, room, label } = build(plan);
  const made = layout(plan, seats, { screen, room }, () => label);
  known.set(plan, made);
  return made;
}
