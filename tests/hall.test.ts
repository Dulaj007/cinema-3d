import { describe, expect, it } from "vitest";
import {
  type Seat,
  BOXES,
  HALL,
  MEASURED,
  SCREEN,
  eyeOf,
  viewFrom as view,
} from "@/hall/layout";
import { buildLabels, buildPerson, buildRoom, buildSeat } from "@/hall/room";
import { STRIDE } from "@/hall/mesh";
import { poseOf } from "@/hall/renderer";

const { seats: SEATS, blocks: BLOCKS, byId: SEAT_BY_ID } = MEASURED;
const seat = (id: string) => SEAT_BY_ID.get(id)!;
const viewFrom = (s: Seat) => view(s, SCREEN);

describe("the measured hall", () => {
  it("has 182 seats and 14 couple boxes", () => {
    expect(SEATS).toHaveLength(210);
    expect(SEAT_BY_ID.size).toBe(210);
    expect(SEATS.filter((s) => s.kind === "seat")).toHaveLength(182);
    expect(new Set(SEATS.filter((s) => s.box).map((s) => s.box)).size).toBe(14);
  });

  it("keeps every seat inside the walls and apart from the others", () => {
    for (const a of SEATS) {
      // The longest rows end between two pillars.
      expect(Math.abs(a.x) + 0.25).toBeLessThan(HALL.wall);
      expect(a.z).toBeLessThan(HALL.back);
      for (const b of SEATS)
        if (a.id < b.id) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(0.5);
    }
  });

  it("puts both seats of a couple box between its walls", () => {
    const spans = [BOXES.left, BOXES.right].flatMap((walls) =>
      walls.slice(1).map((to, i) => [walls[i], to]),
    );
    for (const s of SEATS.filter((s) => s.box))
      expect(
        spans.some(([from, to]) => s.x - 0.25 > from && s.x + 0.25 < to),
        s.id,
      ).toBe(true);
  });

  it("leaves real space between the first row and the screen", () => {
    // The first version of the site had 3.9 metres here, and the screen was all around you.
    const [, , z] = eyeOf(seat("K12"));
    expect(z + SCREEN.curve).toBeGreaterThan(6.5);
    expect(viewFrom(seat("K12")).width).toBeLessThan(90);
  });

  it("rises towards the back, so nobody looks into a head", () => {
    const rows = ["K", "J", "I", "H", "G", "F", "E", "D", "C", "B", "A"].map((row) =>
      eyeOf(seat(`${row}8`)),
    );
    for (let i = 1; i < rows.length; i++) {
      expect(rows[i][1]).toBeGreaterThan(rows[i - 1][1]);
      expect(rows[i][2]).toBeGreaterThan(rows[i - 1][2]);
    }
  });

  it("splits rows where there is an aisle or a wall", () => {
    expect(BLOCKS.flat()).toHaveLength(210);
    expect(
      BLOCKS.filter((block) => block[0].kind === "box").every(
        (block) => block.length === 2,
      ),
    ).toBe(true);
    expect(BLOCKS.find((block) => block.includes(seat("F8")))).not.toContain(seat("F9"));
  });
});

describe("the view", () => {
  it("prefers the middle among seats that are equally good", () => {
    const row = ["E8", "E9", "E10", "E11", "E12", "E13"].map(seat);
    const best = row.reduce((a, b) => (viewFrom(b).score > viewFrom(a).score ? b : a));
    expect(Math.abs(best.x)).toBe(Math.min(...row.map(({ x }) => Math.abs(x))));
  });

  it("is best in the middle, too close in front and slanted at the sides", () => {
    expect(viewFrom(seat("F12")).label).toBe("Best view");
    expect(viewFrom(seat("K12")).label).toBe("Close to the screen");
    expect(viewFrom(seat("H1")).label).toBe("From the side");
    expect(viewFrom(seat("B9")).score).toBeGreaterThan(0.8);
  });

  it("gets smaller from row to row", () => {
    const widths = ["K12", "I12", "F12", "C12", "A9"].map(
      (id) => viewFrom(seat(id)).width,
    );
    expect(widths).toEqual([...widths].sort((a, b) => b - a));
  });

  it("starts with the eyes on the screen", () => {
    for (const s of SEATS) {
      const { eye, yaw, pitch } = poseOf(s, SCREEN);
      // Follow the line of sight to the plane of the screen.
      const away = eye[2] + SCREEN.curve;
      expect(Math.abs(eye[0] + Math.tan(yaw) * away), s.id).toBeLessThan(
        SCREEN.width / 2,
      );
      const height = eye[1] + (Math.tan(pitch) * away) / Math.cos(yaw);
      expect(height, s.id).toBeGreaterThan(SCREEN.bottom);
      expect(height, s.id).toBeLessThan(SCREEN.top);
    }
  });
});

describe("the model", () => {
  it.each([
    ["room", buildRoom(MEASURED)],
    ["seat", buildSeat()],
    ["person", buildPerson()],
  ])("has clean triangles: %s", (_, mesh) => {
    const count = mesh.vertices.length / STRIDE;
    expect(mesh.vertices.every(Number.isFinite)).toBe(true);
    expect(Math.max(...mesh.indices)).toBeLessThan(count);
    for (let i = 0; i < count; i++) {
      const [x, y, z] = mesh.vertices.subarray(i * STRIDE + 3, i * STRIDE + 6);
      expect(Math.hypot(x, y, z)).toBeCloseTo(1, 3);
    }
  });

  it("numbers every seat", () => {
    const labels = new Set(buildLabels(MEASURED).map((label) => label.text));
    for (const s of SEATS.filter((s) => s.kind === "seat"))
      expect(labels).toContain(s.id);
  });
});
