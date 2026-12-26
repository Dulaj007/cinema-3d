import { describe, expect, it } from "vitest";
import { filmBySlug, films } from "@/data/films";
import { SEATS, SEAT_BY_ID } from "@/hall/layout";
import {
  comingAfter,
  findShow,
  playingOn,
  programme,
  roomLeft,
  showsOn,
  startsAt,
  takenSeats,
} from "@/lib/shows";
import { addDays, moment, toMinutes } from "@/lib/time";

const from = "2026-12-20";
const days = Array.from({ length: 120 }, (_, i) => addDays(from, i));

describe("the programme", () => {
  it("never shows two films at once, because there is one hall", () => {
    for (const day of days) {
      const shows = showsOn(day);
      expect(shows.length, day).toBeGreaterThan(2);
      for (let i = 0; i < shows.length; i++) {
        const [now, next] = [shows[i], shows[i + 1]];
        const film = filmBySlug(now.film)!;
        expect(film.release <= day && film.languages.includes(now.language)).toBe(true);
        if (next)
          expect(toMinutes(next.time) - toMinutes(now.time)).toBeGreaterThanOrEqual(
            film.runtime! + 15,
          );
      }
    }
  });

  it("gives every film of the week a time", () => {
    const now = moment(from, "09:00");
    const shown = new Set(
      programme(now).flatMap(({ shows }) => shows.map((show) => show.film)),
    );
    for (const film of playingOn(from)) expect(shown).toContain(film.slug);
  });

  it("starts on the clock of the cinema", () => {
    expect(startsAt(showsOn(from)[0])).toBe(moment(from, "10:30"));
  });

  it("finds a show by its address and refuses everything else", () => {
    const show = showsOn(from)[1];
    expect(findShow(show.id)).toEqual(show);
    for (const id of [
      "",
      "x",
      "2026-12-20-0101",
      "2026-99-99-1030",
      `${show.id}/..`,
      "2020-01-01-1030",
    ])
      expect(findShow(id), id).toBeUndefined();
  });

  it("lists coming films in the order in which they come", () => {
    const dates = comingAfter(from).map((film) => film.release);
    expect(dates).toEqual([...dates].sort());
    expect(
      comingAfter(from).length + films.filter((film) => film.release <= from).length,
    ).toBe(films.length);
  });
});

describe("sold seats", () => {
  it("are the same on every phone, and couple boxes are never cut in half", () => {
    for (const day of days.slice(0, 20))
      for (const show of showsOn(day)) {
        const taken = takenSeats(show);
        expect(taken).toEqual(takenSeats({ ...show }));
        expect(taken.size).toBeLessThan(SEATS.length);
        for (const id of taken) {
          const { box } = SEAT_BY_ID.get(id)!;
          if (box)
            expect(
              SEATS.filter((seat) => seat.box === box).every((seat) =>
                taken.has(seat.id),
              ),
            ).toBe(true);
        }
        expect(roomLeft(show)).toMatch(/free|few/);
      }
  });
});
