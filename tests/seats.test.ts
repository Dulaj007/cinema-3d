import { describe, expect, it } from "vitest";
import { MAX_PARTY, PRICES, rupees } from "@/data/cinema";
import { SEATS, SEAT_BY_ID, viewFrom, type Seat } from "@/hall/layout";
import { bill, change, complete, seatNames, tap, together } from "@/lib/seats";
import { showsOn, takenSeats } from "@/lib/shows";

const none = new Set<string>();
const seat = (id: string) => SEAT_BY_ID.get(id)!;
const ids = (seats: Seat[]) => seats.map((s) => s.id);
const neighbours = (seats: Seat[]) =>
  seats.every((s, i) => !i || (s.row === seats[0].row && s.x - seats[i - 1].x < 0.6));

describe("choosing seats", () => {
  it("offers good seats next to each other for every size of group", () => {
    for (let adults = 1; adults <= MAX_PARTY; adults++) {
      const seats = together({ adults, children: 0 }, none);
      expect(seats).toHaveLength(adults);
      expect(neighbours(seats)).toBe(true);
      expect(viewFrom(seats[0]).score).toBeGreaterThan(0.75);
    }
  });

  it("gives you the seat you touch, and never one that is taken", () => {
    for (const show of showsOn("2026-12-27")) {
      const taken = takenSeats(show);
      for (const at of SEATS.filter((s) => !taken.has(s.id))) {
        const seats = tap(at, [], { adults: 2, children: 1 }, taken);
        expect(seats.length).toBeGreaterThan(0);
        expect(seats.some((s) => taken.has(s.id))).toBe(false);
        expect(seats).toContain(at);
      }
    }
  });

  it("moves the whole group with one tap", () => {
    const party = { adults: 3, children: 0 };
    const seats = tap(seat("H14"), together(party, none), party, none);
    expect(ids(seats)).toEqual(["H15", "H14", "H13"]);
  });

  it("gives one seat back and fills the gap with the next tap", () => {
    const party = { adults: 3, children: 0 };
    const start = tap(seat("H14"), [], party, none);
    const two = tap(seat("H13"), start, party, none);
    expect(ids(two)).toEqual(["H15", "H14"]);
    expect(complete(two, party)).toBe(false);
    const three = tap(seat("E11"), two, party, none);
    expect(ids(three)).toEqual(["H15", "H14", "E11"]);
    expect(complete(three, party)).toBe(true);
  });

  it("sells couple boxes only as a whole", () => {
    const party = { adults: 2, children: 1 };
    const boxes = tap(seat("B9"), together(party, none), party, none);
    expect(boxes).toHaveLength(4);
    expect(new Set(boxes.map((s) => s.box)).size).toBe(2);
    expect(tap(boxes[0], boxes, party, none)).toHaveLength(2);
    expect(bill(boxes, party).total).toBe(2 * PRICES.box);
  });

  it("ignores taps on taken seats", () => {
    const start = [seat("F11"), seat("F12")];
    expect(tap(seat("F13"), start, { adults: 2, children: 0 }, new Set(["F13"]))).toEqual(
      start,
    );
  });

  it("takes what is free around a seat and asks for the rest", () => {
    const party = { adults: 3, children: 0 };
    const taken = new Set(["F10", "F13"]);
    const two = tap(seat("F12"), together(party, taken), party, taken);
    expect(ids(two)).toEqual(["F12", "F11"]);
    expect(complete(two, party)).toBe(false);
  });

  it("keeps an adult in every group and stops at the limit", () => {
    expect(change({ adults: 1, children: 2 }, "adults", -1)).toEqual({
      adults: 1,
      children: 2,
    });
    expect(change({ adults: 1, children: 0 }, "children", -1)).toEqual({
      adults: 1,
      children: 0,
    });
    expect(change({ adults: 5, children: 3 }, "children", 1)).toEqual({
      adults: 5,
      children: 3,
    });
    expect(change({ adults: 5, children: 2 }, "children", 1)).toEqual({
      adults: 5,
      children: 3,
    });
  });
});

describe("the bill", () => {
  it("adds up", () => {
    const party = { adults: 2, children: 1 };
    const { lines, total } = bill(together(party, none), party);
    expect(lines.map((line) => line.amount)).toEqual([1600, 400]);
    expect(rupees(total)).toBe("Rs. 2,000");
    expect(rupees(400)).toBe("Rs. 400");
  });

  it("names seats the way people say them", () => {
    const name = (...list: string[]) => seatNames(list.map((id) => ({ id })));
    expect([
      name("F12"),
      name("F12", "F11"),
      name("F13", "F11", "F12"),
      name("G3", "F9", "F10"),
    ]).toEqual(["F12", "F11 and F12", "F11 to F13", "F9, F10 and G3"]);
  });
});
