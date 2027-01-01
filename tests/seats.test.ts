import { describe, expect, it } from "vitest";
import { MEASURED, viewFrom, type Seat } from "@/hall/layout";
import { sampleCrowd } from "@/lib/samples";
import * as seats from "@/lib/seats";
import { MAX_PARTY, change, complete, people, seatNames, type Party } from "@/lib/seats";
import { rupees } from "@/lib/site";

const PRICES = { adult: 800, child: 400, box: 1800 };
const together = (party: Party, taken: ReadonlySet<string>) =>
  seats.together(party, taken, MEASURED);
const tap = (at: Seat, chosen: Seat[], party: Party, taken: ReadonlySet<string>) =>
  seats.tap(at, chosen, party, taken, MEASURED);
const fit = (chosen: Seat[], party: Party, taken: ReadonlySet<string>) =>
  seats.fit(chosen, party, taken, MEASURED);
const bill = (chosen: Seat[], party: Party) => seats.bill(chosen, party, PRICES);

const none = new Set<string>();
const seat = (id: string) => MEASURED.byId.get(id)!;
const ids = (seats: Seat[]) => seats.map((s) => s.id);
const neighbours = (seats: Seat[]) =>
  seats.every((s, i) => !i || (s.row === seats[0].row && s.x - seats[i - 1].x < 0.6));

describe("choosing seats", () => {
  it("offers good seats next to each other for every size of group", () => {
    for (let adults = 1; adults <= MAX_PARTY; adults++) {
      const seats = together({ adults, children: 0 }, none);
      expect(seats).toHaveLength(adults);
      expect(neighbours(seats)).toBe(true);
      expect(viewFrom(seats[0], MEASURED.screen).score).toBeGreaterThan(0.75);
    }
  });

  it("gives you the seat you touch, and never one that is taken", () => {
    for (const time of ["10:30", "16:00", "19:30"]) {
      const taken = sampleCrowd({ id: time, day: "2026-12-27", time }, MEASURED);
      for (const at of MEASURED.seats.filter((s) => !taken.has(s.id))) {
        const seats = tap(at, [], { adults: 2, children: 1 }, taken);
        expect(seats.length).toBeGreaterThan(0);
        expect(seats.some((s) => taken.has(s.id))).toBe(false);
        expect(seats).toContain(at);
      }
    }
  });

  it("lets everybody of a group sit somewhere else", () => {
    const party = { adults: 3, children: 0 };
    let chosen = together(party, none);
    for (const id of ["F4", "H14", "D9"]) {
      chosen = tap(seat(id), chosen, party, none);
      // There is never one seat too many, so nobody pays for a seat by mistake.
      expect(chosen).toHaveLength(3);
    }
    expect(ids(chosen)).toEqual(["F4", "H14", "D9"]);
    // One more tap moves the seat that was chosen first.
    expect(ids(tap(seat("F5"), chosen, party, none))).toEqual(["H14", "D9", "F5"]);
  });

  it("gives one seat back and takes another one with the next tap", () => {
    const party = { adults: 3, children: 0 };
    const start = [seat("H15"), seat("H14"), seat("H13")];
    const two = tap(seat("H14"), start, party, none);
    expect(ids(two)).toEqual(["H15", "H13"]);
    expect(complete(two, party)).toBe(false);
    const three = tap(seat("E11"), two, party, none);
    expect(ids(three)).toEqual(["H15", "H13", "E11"]);
    expect(complete(three, party)).toBe(true);
  });

  it("leaves everybody where they are when somebody joins or stays at home", () => {
    const apart = [seat("F4"), seat("H14")];
    const three = fit(apart, { adults: 2, children: 1 }, none);
    expect(ids(three).slice(0, 2)).toEqual(["F4", "H14"]);
    // The new one sits beside one of them.
    expect(["F3", "F5", "H13", "H15"]).toContain(three[2].id);
    expect(ids(fit(three, { adults: 2, children: 0 }, none))).toEqual(["F4", "H14"]);
  });

  it("finds a seat for everybody as long as there are enough", () => {
    for (const time of ["10:30", "16:00", "19:30"]) {
      const taken = sampleCrowd({ id: time, day: "2026-12-27", time }, MEASURED);
      const free = MEASURED.seats.filter((s) => !s.box && !taken.has(s.id)).length;
      for (let adults = 1; adults <= MAX_PARTY; adults++) {
        const party = { adults, children: 0 };
        const chosen = together(party, taken);
        expect(chosen).toHaveLength(Math.min(people(party), free));
        expect(new Set(chosen).size).toBe(chosen.length);
        expect(chosen.some((s) => taken.has(s.id))).toBe(false);
      }
    }
  });

  it("sells couple boxes only as a whole", () => {
    const party = { adults: 2, children: 1 };
    const one = tap(seat("B9"), together(party, none), party, none);
    expect(one).toHaveLength(2);
    expect(complete(one, party)).toBe(false);
    const two = tap(seat("B3"), one, party, none);
    expect(two).toHaveLength(4);
    expect(new Set(two.map((s) => s.box)).size).toBe(2);
    expect(tap(two[0], two, party, none)).toHaveLength(2);
    expect(bill(two, party).total).toBe(2 * PRICES.box);
    // Back to single seats: no box stays behind.
    expect(ids(tap(seat("F11"), two, party, none))).toEqual(["F11"]);
  });

  it("ignores taps on taken seats", () => {
    const start = [seat("F11"), seat("F12")];
    expect(tap(seat("F13"), start, { adults: 2, children: 0 }, new Set(["F13"]))).toEqual(
      start,
    );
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
