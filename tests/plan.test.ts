import { describe, expect, it } from "vitest";
import { layoutOf, viewFrom } from "@/hall/layout";
import {
  LIMITS,
  blank,
  draw,
  pairsOnly,
  readPlan,
  rowName,
  type BuiltPlan,
  type BuiltRow,
} from "@/hall/plan";
import { buildLabels, buildRoom } from "@/hall/room";
import { fragment } from "@/hall/shader";
import { together } from "@/lib/seats";

const hall = blank({ rows: 10, seats: 20, aisles: 2, boxes: 2 });
const nobody = new Set<string>();

describe("a hall that somebody draws", () => {
  it("has the seats of its plan, with a number for each of them", () => {
    const { seats, rows, byId } = layoutOf(hall);
    expect(seats).toHaveLength(240 - 2 * 2);
    expect(byId.size).toBe(seats.length);
    expect(rows.map((row) => row.name).join("")).toBe("LKJIHGFEDCBA");
    expect(seats[0].id).toBe("L1");
    expect(seats[0].x).toBeLessThan(0);
    const mirrored = layoutOf({ ...hall, first: "right" }).seats;
    expect(mirrored[0].id).toBe("L20");
  });

  it("keeps everybody inside the walls, apart from each other and behind the screen", () => {
    for (const plan of [
      hall,
      { ...hall, shifted: true },
      { ...hall, rise: 0.5, pitch: 0.85 },
      blank({ rows: 1, seats: 2, aisles: 0, boxes: 0 }),
      { ...blank({ rows: 20, seats: 34, aisles: 1, boxes: 0 }), screen: 26 },
    ] as BuiltPlan[]) {
      const { seats, room, screen } = layoutOf(plan);
      for (const seat of seats) {
        expect(Math.abs(seat.x) + 0.28).toBeLessThan(room.pillar + 0.2);
        expect(seat.z).toBeGreaterThan(2);
        expect(seat.z).toBeLessThan(room.back);
        expect(seat.y + 1.9).toBeLessThan(room.ceiling);
      }
      for (let i = 1; i < seats.length; i++)
        if (seats[i].row === seats[i - 1].row)
          expect(seats[i].x - seats[i - 1].x).toBeGreaterThan(0.49);
      expect(screen.top).toBeLessThan(room.ceiling);
      expect(screen.width / 2).toBeLessThan(room.wall);
    }
  });

  it("finds the aisles, also where only some rows leave space", () => {
    const { room, rows } = layoutOf(hall);
    const inner = room.aisles.filter(([from, to]) => from > -room.wall && to < room.wall);
    expect(inner).toHaveLength(2);
    expect(rows[0].label).toBeGreaterThan(inner[0][0]);
    expect(rows[0].label).toBeLessThan(inner[0][1]);
    const closed = { ...hall, rows: [...hall.rows] };
    closed.rows[0] = { ...closed.rows[0], cells: "x".repeat(24) };
    expect(
      layoutOf(closed).room.aisles.filter(([from, to]) => from > -6 && to < 6),
    ).toEqual([]);
  });

  it("sells couple boxes as pairs", () => {
    expect(pairsOnly("xxx..xx.x")).toBe("xx...xx..");
    const boxes = layoutOf(hall).seats.filter((seat) => seat.box);
    for (const seat of boxes) {
      const both = boxes.filter((other) => other.box === seat.box);
      expect(both).toHaveLength(2);
      expect(both.map((one) => one.side)).toEqual(["left", "right"]);
    }
    // A lounge has nothing else, and still has a best place.
    const lounge = layoutOf(blank({ rows: 0, seats: 8, aisles: 0, boxes: 3 }));
    expect(together({ adults: 3, children: 0 }, nobody, lounge)).toHaveLength(4);
  });

  it("has a good place in the middle and a worse one in front", () => {
    const layout = layoutOf(hall);
    const view = (id: string) => viewFrom(layout.byId.get(id)!, layout.screen);
    expect(view("E10").score).toBeGreaterThan(view("L1").score);
    const best = together({ adults: 2, children: 0 }, nobody, layout);
    expect(best).toHaveLength(2);
    expect(Math.abs(best[0].x)).toBeLessThan(2);
  });

  it("can be drawn in 3D", () => {
    for (const plan of [hall, { ...hall, rise: 0.4 }]) {
      const layout = layoutOf(plan);
      const mesh = buildRoom(layout);
      expect(mesh.vertices.every(Number.isFinite)).toBe(true);
      expect(mesh.indices.length % 3).toBe(0);
      const labels = buildLabels(layout);
      expect(labels).toHaveLength(200 + 18);
      expect(labels.at(-1)?.text).toBe("A 17-18");
      expect(fragment(layout)).not.toMatch(/NaN|undefined|Infinity/);
    }
  });
});

describe("a plan from outside", () => {
  it("is taken when it is one", () => {
    expect(readPlan(JSON.parse(JSON.stringify(hall)))).toEqual(hall);
  });
  it("is brought into its limits", () => {
    const wild = readPlan({
      ...hall,
      screen: 900,
      pitch: "abc",
      rows: [{ name: "a1", kind: "sofa", cells: "xx<script>x" }],
    })!;
    expect(wild.screen).toBe(LIMITS.screen[1]);
    expect(wild.pitch).toBe(LIMITS.pitch[0]);
    expect(wild.rows).toEqual([{ name: "A", kind: "seat", cells: "xx........x" }]);
  });
  it.each([
    null,
    "plan",
    { model: "built" },
    { ...hall, rows: [] },
    { ...hall, rows: [{ name: "A", kind: "seat", cells: "..." }] },
    { ...hall, rows: [hall.rows[0], hall.rows[0]] },
    { ...hall, rows: [{ ...hall.rows[0], name: "1" }] },
    {
      ...hall,
      rows: Array.from({ length: 30 }, (_, i) => ({
        name: rowName(i),
        kind: "seat",
        cells: "x".repeat(44),
      })),
    },
  ])("is refused when it is not one (%#)", (value) =>
    expect(readPlan(value)).toBeUndefined(),
  );
  it("names rows after Z too", () => {
    expect([0, 25, 26, 29].map(rowName)).toEqual(["A", "Z", "AA", "AD"]);
  });
});

describe("the pen", () => {
  const hall = (cells: string, kind: BuiltRow["kind"] = "seat"): BuiltRow[] =>
    ["C", "B", "A"].map((name) => ({ name, kind, cells }));
  const cells = (rows: BuiltRow[]) => rows.map((row) => row.cells);

  it("leaves nothing out when the mouse is fast", () => {
    expect(cells(draw(hall("xxxx"), [0, 1], [2, 1], "."))).toEqual(Array(3).fill("x.xx"));
    expect(cells(draw(hall("...."), [0, 0], [2, 2], "x"))).toEqual([
      "x...",
      ".x..",
      "..x.",
    ]);
  });
  it("draws couple boxes as pairs", () => {
    const [row] = draw(hall("xxxxxx", "box"), [0, 2], [0, 3], ".");
    expect(row.cells).toBe("xx..xx");
    expect(draw([row], [0, 2], [0, 3], "x")[0].cells).toBe("xxxxxx");
  });
  it("leaves the rows it was given alone", () => {
    const rows = hall("xx");
    draw(rows, [0, 0], [2, 1], ".");
    expect(cells(rows)).toEqual(["xx", "xx", "xx"]);
  });
});
