import { BOXES, BOX_ROWS, HALL, MEASURED, SCREEN, SEAT_ROWS, type Seat } from "./layout";
import { Builder, type Mesh, type Vec } from "./mesh";

/** What a surface is made of. The numbers are the same in shader.ts. */
export const M = {
  paint: 0,
  panel: 1,
  band: 2,
  ceiling: 3,
  floor: 4,
  black: 5,
  partition: 6,
  plastic: 7,
  tube: 8,
  lamp: 9,
  white: 10,
  wood: 11,
  brass: 12,
  trim: 13,
  seat: 14,
  cloth: 16,
  hair: 17,
  skin: 18,
  screen: 20,
} as const;

const PILLARS = [0, 1, 2, 3, 4, 5].map((n) => 3.8 + 3.04 * n);
/** Height of the ledge with the lights, of the red band above it and of the big panels. */
const Y = { ledge: 3.12, band: 3.53, panel: 4.13, cornice: 7.3 };

const seatRow = (row: string) => MEASURED.seats.find((seat) => seat.row === row)!;

/** Everything that never moves: walls, floor, ceiling, screen, couple boxes. */
export function buildRoom(): Mesh {
  const b = new Builder();
  const { front, back, ceiling, wall, stage } = HALL;

  // ceiling and the two ends of the hall
  b.quad(
    [-wall, ceiling, front],
    [wall, ceiling, front],
    [wall, ceiling, back],
    [-wall, ceiling, back],
    M.ceiling,
  );
  b.quad(
    [-wall, 0, front],
    [wall, 0, front],
    [wall, ceiling, front],
    [-wall, ceiling, front],
    M.black,
  );
  b.quad(
    [wall, 0, back],
    [-wall, 0, back],
    [-wall, ceiling, back],
    [wall, ceiling, back],
    M.panel,
  );
  b.box([-0.9, 5.75, back - 0.06], [0.9, 6.65, back], M.paint, 0, "n");
  b.quad(
    [0.35, 6.02, back - 0.08],
    [-0.35, 6.02, back - 0.08],
    [-0.35, 6.4, back - 0.08],
    [0.35, 6.4, back - 0.08],
    M.lamp,
    0.5,
  );
  b.box([-wall, 0, front], [wall, stage.height, stage.edge], M.black, 0, "bn");

  // the curved screen and its black frame
  const columns = 24;
  const half = SCREEN.width / 2;
  const bend = (x: number) => -SCREEN.curve * (1 - (x / half) ** 2);
  for (let i = 0; i < columns; i++) {
    const [x0, x1] = [i, i + 1].map((k) => -half + (k / columns) * SCREEN.width);
    b.quad(
      [x0, SCREEN.bottom, bend(x0)],
      [x1, SCREEN.bottom, bend(x1)],
      [x1, SCREEN.top, bend(x1)],
      [x0, SCREEN.top, bend(x0)],
      M.screen,
    );
  }
  for (const s of [-1, 1])
    b.box(
      [s > 0 ? half : -half - 0.16, SCREEN.bottom - 0.12, -0.7],
      [s > 0 ? half + 0.16 : -half, SCREEN.top + 0.12, 0.05],
      M.black,
      0,
      "bn",
    );
  b.box([-half, SCREEN.top, -0.7], [half, SCREEN.top + 0.14, 0.02], M.black, 0, "n");
  b.box(
    [-half, SCREEN.bottom - 0.14, -0.7],
    [half, SCREEN.bottom, 0.02],
    M.black,
    0,
    "n",
  );

  for (const s of [-1, 1]) buildSide(b, s);
  buildFloor(b);
  buildBoxes(b);

  // the oil lamp and the lectern that stand on the stage
  lathe(
    b,
    [-1.1, stage.height, 0.35],
    [
      [0.2, 0],
      [0.2, 0.03],
      [0.05, 0.07],
      [0.025, 0.12],
      [0.025, 0.55],
      [0.06, 0.58],
      [0.02, 0.62],
      [0.02, 0.95],
      [0.11, 1],
      [0.12, 1.04],
      [0.03, 1.05],
      [0.02, 1.2],
      [0.05, 1.28],
      [0, 1.36],
    ],
    M.brass,
  );
  b.box([2.75, stage.height, 0.1], [3.2, 1.25, 0.45], M.wood, 0, "b");
  b.box([2.65, 1.25, 0.05], [3.3, 1.31, 0.52], M.wood);
  return b.build();
}

/** One long wall with pillars, light ledge, panels, speakers and fans. `s` is -1 for left. */
function buildSide(b: Builder, s: number) {
  const { front, back, ceiling, wall, pillar } = HALL;
  /** A flat piece that looks into the hall. */
  const face = (
    depth: number,
    z0: number,
    z1: number,
    y0: number,
    y1: number,
    material: number,
    extra = 0,
  ) => {
    const x = s * depth;
    const [a, c] = s < 0 ? [z0, z1] : [z1, z0];
    b.quad([x, y0, c], [x, y0, a], [x, y1, a], [x, y1, c], material, extra);
  };
  const block = (
    d0: number,
    d1: number,
    y0: number,
    y1: number,
    z0: number,
    z1: number,
    material: number,
    extra = 0,
  ) => {
    const xs = [s * d0, s * d1].sort((p, q) => p - q);
    b.box([xs[0], y0, z0], [xs[1], y1, z1], material, extra);
  };

  face(wall, front, back, 0, ceiling, M.paint);
  block(6.5, wall, Y.cornice, ceiling, front, back, M.paint);
  block(6.47, wall, Y.ledge, Y.band, front, back, M.paint);
  face(wall - 0.012, 3.35, back, Y.band, Y.panel, M.band);

  const stops = [front, ...PILLARS, back];
  for (let i = 0; i + 1 < stops.length; i++) {
    const [z0, z1] = [
      stops[i] + (i ? 0.2 : 0),
      stops[i + 1] - (i + 2 < stops.length ? 0.2 : 0),
    ];
    const base = Math.max(floorAt(z0), floorAt(z1)) + 0.62;
    face(
      wall - 0.03,
      z0 + 0.1,
      z1 - 0.1,
      i ? Y.panel : Y.band + 0.1,
      Y.cornice - 0.04,
      M.panel,
    );
    if (base < 2.6) face(wall - 0.03, z0 + 0.1, z1 - 0.1, base, Y.ledge - 0.1, M.panel);
    if (i) {
      const middle = (z0 + z1) / 2;
      block(
        6.52,
        6.56,
        Y.band + 0.01,
        Y.band + 0.045,
        middle - 0.6,
        middle + 0.6,
        M.tube,
      );
    }
  }
  PILLARS.forEach((z, n) => {
    block(pillar, wall, 0, ceiling, z - 0.2, z + 0.2, M.paint, 1);
    block(pillar - 0.09, pillar, 3.22, 3.42, z - 0.04, z + 0.04, M.plastic);
    b.quad(
      [s * (pillar - 0.08), 3.215, z - 0.03],
      [s * (pillar - 0.01), 3.215, z - 0.03],
      [s * (pillar - 0.01), 3.215, z + 0.03],
      [s * (pillar - 0.08), 3.215, z + 0.03],
      M.lamp,
      1,
    );
    if (n < 5) block(6.34, 6.6, 3.98, 4.42, z + 0.34, z + 0.64, M.plastic, 1);
    // the fan: a bracket, a hub and three blades that face the seats
    if (n > 0) {
      const hub: Vec = [s * (pillar - 0.42), 4.02, z];
      block(pillar - 0.4, pillar, 4.0, 4.04, z - 0.02, z + 0.02, M.plastic);
      b.soft([0.06, 0.07, 0.07], 0.05, 2, M.plastic, 0, (p) => [
        p[0] + hub[0],
        p[1] + hub[1],
        p[2] + hub[2],
      ]);
      for (let k = 0; k < 3; k++) {
        const angle = (k * 2 * Math.PI) / 3 + n * 0.7 + (s > 0 ? 0.4 : 0);
        const [cy, cz] = [Math.cos(angle), Math.sin(angle)];
        b.soft([0.008, 0.27, 0.06], 0.008, 1, M.plastic, 0, (p) => {
          const along = p[1] + 0.35;
          const across = p[2] * (0.75 + along * 0.6);
          return [
            hub[0] + p[0] + across * 0.25,
            hub[1] + along * cy - across * cz,
            hub[2] + along * cz + across * cy,
          ];
        });
      }
    }
  });
  for (const z of [14.45, 17.5])
    b.soft([0.12, 0.16, 0.5], 0.04, 2, M.white, 0, (p) => [
      s * 6.42 + p[0],
      3.18 + p[1],
      z + p[2],
    ]);
}

/** Steps in the floor: one per row, then up to the couple boxes. */
function floorAt(z: number): number {
  const { B, A } = BOXES.rows;
  if (z > A.wall) return A.floor;
  if (z > B.wall) return B.floor;
  const row = SEAT_ROWS.findIndex((r) => z < seatRow(r).z + 0.12);
  return row < 0 ? seatRow("C").y : seatRow(SEAT_ROWS[row]).y;
}

function buildFloor(b: Builder) {
  const { wall, back, stage } = HALL;
  const { B, A } = BOXES.rows;
  const step = (
    x0: number,
    x1: number,
    z0: number,
    z1: number,
    y: number,
    from: number,
  ) => {
    b.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], M.floor);
    if (y > from)
      b.quad([x1, from, z0], [x0, from, z0], [x0, y, z0], [x1, y, z0], M.floor, 1);
  };
  let z = stage.edge;
  let y = 0;
  for (const row of SEAT_ROWS) {
    const seat = seatRow(row);
    const end = row === "C" ? B.wall : seat.z + 0.12;
    step(-wall, wall, z, end, seat.y, y);
    [z, y] = [end, seat.y];
  }
  // Boxes left and right of the aisle, and stairs between them.
  const [left, right] = [0.63, BOXES.right[0]];
  for (const [x0, x1] of [
    [-wall, left],
    [right, wall],
  ]) {
    step(x0, x1, B.wall, A.wall, B.floor, y);
    step(x0, x1, A.wall, back, A.floor, B.floor);
  }
  const stairs = 5;
  for (let i = 0; i < stairs; i++) {
    const from = y + ((A.floor - y) * i) / stairs;
    const last = i === stairs - 1;
    step(
      left,
      right,
      B.wall + 0.1 + i * 0.42,
      last ? back : B.wall + 0.1 + (i + 1) * 0.42,
      y + ((A.floor - y) * (i + 1)) / stairs,
      from,
    );
  }
  step(left, right, B.wall, B.wall + 0.1, y, y);
}

/** The low walls around the couple boxes, and a sofa in each of them. */
function buildBoxes(b: Builder) {
  const { left, right, rows, wallHeight } = BOXES;
  const t = 0.025;
  for (const row of ["B", "A"] as const) {
    const { wall, floor, seat } = rows[row];
    const top = floor + wallHeight;
    const low = row === "B" ? seatRow("C").y : rows.B.floor;
    const rail = (a: Vec, c: Vec) => b.box(a, c, M.trim);
    for (const [x0, x1] of [
      [-HALL.pillar, row === "B" ? 0.63 : left.at(-1)!],
      [right[0], HALL.pillar],
    ]) {
      b.box([x0, low, wall - t], [x1, top, wall + t], M.partition, 0, "tb");
      rail([x0, top, wall - 0.04], [x1, top + 0.035, wall + 0.04]);
    }
    if (row === "B") {
      b.box([0.63 - t, low, wall], [0.63 + t, top, wall + 0.55], M.partition, 0, "tbn");
      rail([0.63 - 0.04, top, wall], [0.63 + 0.04, top + 0.035, wall + 0.55]);
    }
    for (const x of [...left, ...right]) {
      const end = wall + 1.55;
      // The front corner of every wall is cut off.
      for (const side of [-1, 1]) {
        const at = x + side * t;
        b.quad(
          [at, floor, wall + 0.26],
          [at, floor, end],
          [at, top, end],
          [at, top, wall + 0.26],
          M.partition,
        );
        b.quad(
          [at, floor, wall],
          [at, floor, wall + 0.26],
          [at, top, wall + 0.26],
          [at, top - 0.28, wall],
          M.partition,
        );
      }
      rail([x - 0.035, top, wall + 0.26], [x + 0.035, top + 0.03, end]);
      b.quad(
        [x - 0.035, top - 0.25, wall],
        [x + 0.035, top - 0.25, wall],
        [x + 0.035, top + 0.03, wall + 0.26],
        [x - 0.035, top + 0.03, wall + 0.26],
        M.trim,
      );
    }
    const middles = [left, right].flatMap((walls) =>
      walls.slice(1).map((to, i) => (walls[i] + to) / 2),
    );
    for (const x of middles) {
      const place =
        (y: number, z: number, lean = 0) =>
        (p: Vec): Vec => [x + p[0], floor + y + p[1], seat + z + p[2] + p[1] * lean];
      b.soft([0.6, 0.12, 0.3], 0.07, 2, M.seat, 0.3, place(0.32, -0.42));
      b.soft(
        [0.6, 0.32, 0.085],
        0.08,
        2,
        M.seat,
        (p) => 0.5 + p[1] * 1.6,
        place(0.68, -0.09, 0.2),
      );
      b.box(
        [x - 0.55, floor, seat - 0.62],
        [x + 0.55, floor + 0.22, seat - 0.1],
        M.black,
        0,
        "bt",
      );
    }
  }
}

/** A round thing from a profile of radius and height. */
function lathe(
  b: Builder,
  [x, y, z]: Vec,
  profile: [number, number][],
  material: number,
) {
  const n = 14;
  for (let k = 0; k + 1 < profile.length; k++) {
    const [[r0, h0], [r1, h1]] = [profile[k], profile[k + 1]];
    for (let i = 0; i < n; i++) {
      const [a0, a1] = [i, i + 1].map((j) => (j / n) * 2 * Math.PI);
      const p = (r: number, h: number, a: number): Vec => [
        x + r * Math.sin(a),
        y + h,
        z + r * Math.cos(a),
      ];
      b.quad(p(r0, h0, a0), p(r0, h0, a1), p(r1, h1, a1), p(r1, h1, a0), material);
    }
  }
}

/** One cinema seat. The number plate is at y 0.92, z 0; whoever sits in it looks towards -z. */
export function buildSeat(): Mesh {
  const b = new Builder();
  b.soft(
    [0.252, 0.33, 0.075],
    0.07,
    3,
    M.seat,
    (p) => p[1] + 0.66,
    ([x, y, z]) => {
      const w = x / 0.252;
      const high = (y + 0.33) / 0.66;
      return [
        x * (0.93 + 0.07 * high),
        0.665 + y - 0.035 * w * w * high,
        z - 0.075 + (y - 0.26) * 0.17 - 0.035 * w * w,
      ];
    },
  );
  // The cushion folds up when nobody sits on it.
  b.soft([0.235, 0.2, 0.05], 0.045, 2, M.seat, 0.2, ([x, y, z]) => [
    x,
    0.5 + y,
    -0.25 + z - y * 0.12 - 0.03 * (1 - (x / 0.235) ** 2),
  ]);
  for (const s of [-1, 1]) {
    b.soft([0.026, 0.24, 0.2], 0.024, 2, M.seat, 0.25, ([x, y, z]) => [
      s * 0.271 + x,
      0.36 + y,
      -0.27 + z + y * 0.1,
    ]);
    b.soft([0.03, 0.02, 0.21], 0.018, 2, M.plastic, 0, ([x, y, z]) => [
      s * 0.271 + x,
      0.615 + y,
      -0.27 + z,
    ]);
  }
  b.box([-0.24, 0, -0.32], [0.24, 0.13, -0.16], M.black, 0, "b");
  return b.build();
}

/** Somebody who sits in a seat, seen from behind most of the time. */
export function buildPerson(): Mesh {
  const b = new Builder();
  /** Pulls a soft box towards an egg, because heads have no flat sides. */
  const egg = ([x, y, z]: Vec, [a, h, c]: Vec, amount: number): Vec => {
    const k = 1 - amount + amount / (Math.hypot(x / a, y / h, z / c) || 1);
    return [x * k, y * k, z * k];
  };
  // chest and shoulders, sloping up to the neck
  b.soft([0.215, 0.31, 0.11], 0.1, 3, M.cloth, 0, ([x, y, z]) => {
    const h = (y + 0.31) / 0.62;
    const side = Math.abs(x) / 0.215;
    return [
      x * (0.82 + 0.2 * Math.sin(Math.min(1, h * 1.1) * Math.PI * 0.5)),
      0.72 + y - 0.085 * side ** 1.6 * h + 0.03 * (1 - side) * h ** 6,
      -0.265 + z * (0.88 + 0.2 * h) + (y + 0.1) * 0.12,
    ];
  });
  for (const s of [-1, 1]) {
    b.soft([0.052, 0.17, 0.057], 0.05, 2, M.cloth, 0, ([x, y, z]) => [
      s * (0.215 + (0.17 - y) * 0.12) + x,
      0.755 + y,
      -0.27 + z - (0.17 - y) * 0.22,
    ]);
    b.soft([0.08, 0.075, 0.23], 0.07, 2, M.cloth, 1, ([x, y, z]) => [
      s * 0.1 + x,
      0.51 + y,
      -0.52 + z,
    ]);
    b.soft([0.012, 0.03, 0.018], 0.012, 1, M.skin, 0, ([x, y, z]) => [
      s * 0.079 + x,
      1.155 + y,
      -0.29 + z,
    ]);
  }
  b.soft([0.058, 0.08, 0.06], 0.055, 2, M.skin, 0, ([x, y, z]) => [
    x * (1.05 - y * 1.2),
    1.03 + y,
    -0.255 + z - y * 0.1,
  ]);
  const skull: Vec = [0.074, 0.108, 0.092];
  b.soft(skull, 0.074, 3, M.skin, 0, (p) => {
    const [x, y, z] = egg(p, skull, 0.8);
    return [x * (y < 0 ? 1 + y * 2.2 : 1), 1.155 + y, -0.298 + z];
  });
  const hair: Vec = [0.082, 0.092, 0.092];
  b.soft(
    hair,
    0.082,
    3,
    M.hair,
    ([, y, z]) => (z > -0.03 && y < 0 ? 1 : 0),
    (p) => {
      const [x, y, z] = egg(p, hair, 0.75);
      // A fringe in front, down to the neck behind.
      return [
        x,
        1.185 + y * (y < 0 && z > 0 ? 1.15 : 1) + (z < -0.02 && y < 0 ? -y * 0.7 : 0),
        -0.281 + z,
      ];
    },
  );
  return b.build();
}

export interface Label {
  text: string;
  /** Lower left corner, and the directions of a full width and height. */
  at: Vec;
  right: Vec;
  up: Vec;
  yellow: boolean;
}

/** The numbers on the backs of the seats and on the walls of the couple boxes. */
export function buildLabels(): Label[] {
  const labels: Label[] = [];
  const add = (seat: Seat) =>
    labels.push({
      text: seat.id,
      at: [seat.x - 0.055, seat.y + 0.898, seat.z + 0.007],
      right: [0.11, 0, 0],
      up: [0, 0.045, 0.008],
      yellow: false,
    });
  for (const seat of MEASURED.seats) if (seat.kind === "seat") add(seat);
  for (const row of BOX_ROWS as ("A" | "B")[]) {
    const { wall, floor } = BOXES.rows[row];
    const two = (n: number) => String(n).padStart(2, "0");
    [...BOXES.left.slice(0, -1), ...BOXES.right.slice(1)].forEach((x, i) => {
      const s = i < 4 ? 1 : -1;
      const n = BOXES.numbers[i];
      const z = wall + (s > 0 ? 0.52 : 0.32);
      labels.push({
        text: `${row} ${two(n)}-${two(n + 1)}`,
        at: [x + s * 0.03, floor + 0.62, z],
        right: [0, 0, -s * 0.2],
        up: [0, 0.2, 0],
        yellow: true,
      });
    });
  }
  return labels;
}
