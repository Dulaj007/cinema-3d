import { describe, expect, it } from "vitest";
import { sampleFilms } from "@/data/samples";
import type { FilmRow } from "@/db/schema";
import { MEASURED } from "@/hall/layout";
import { sampleCrowd, sampleDay } from "@/lib/samples";
import { inCinema, roomFor, startsAt } from "@/lib/shows";
import { addDays, moment, toMinutes } from "@/lib/time";
import { comingAfter, getFilms, getShow, getWeek } from "@/server/programme";

const from = "2026-12-20";
const films = sampleFilms as FilmRow[];
const days = Array.from({ length: 120 }, (_, i) => addDays(from, i));

describe("sample times", () => {
  it("never show two films at once in one hall", () => {
    for (const day of days) {
      const shows = sampleDay(day, films, 20);
      expect(shows.length, day).toBeGreaterThan(2);
      for (let i = 0; i < shows.length; i++) {
        const [now, next] = [shows[i], shows[i + 1]];
        const film = films.find(({ slug }) => slug === now.film)!;
        expect(film.release <= day && film.languages.includes(now.language)).toBe(true);
        if (next)
          expect(toMinutes(next.time) - toMinutes(now.time)).toBeGreaterThanOrEqual(
            film.runtime! + 15,
          );
      }
    }
  });

  it("sell the same seats on every phone, and never half a couple box", () => {
    for (const day of days.slice(0, 20))
      for (const { time } of sampleDay(day, films, 20)) {
        const taken = sampleCrowd({ id: day + time, day, time }, MEASURED);
        expect(taken).toEqual(sampleCrowd({ id: day + time, day, time }, MEASURED));
        expect(roomFor(210 - taken.size, 210)).toMatch(/free|few/);
        for (const id of taken) {
          const { box } = MEASURED.byId.get(id)!;
          if (box)
            expect(
              MEASURED.seats
                .filter((seat) => seat.box === box)
                .every((seat) => taken.has(seat.id)),
            ).toBe(true);
        }
      }
  });
});

describe("the programme in the database", () => {
  const now = moment(from, "09:00");

  it("starts with samples and adds the days that are missing", async () => {
    const week = await getWeek(now);
    expect(week.map(({ day }) => day)).toEqual(days.slice(0, 7));
    for (const { shows } of week) expect(shows.length).toBeGreaterThan(2);
    expect(startsAt(week[0].shows[0])).toBe(moment(from, "10:30"));
    const later = await getWeek(moment(addDays(from, 3), "09:00"));
    expect(later.slice(0, 4)).toEqual(week.slice(3));
    expect(later[6].shows.length).toBeGreaterThan(2);
  });

  it("finds a show by its address and nothing else", async () => {
    const [{ shows }] = inCinema(await getWeek(now), "misty-lite");
    const found = await getShow(shows[1].id);
    expect(found?.show).toEqual(shows[1]);
    expect(found?.prices).toEqual({ adult: 800, child: 400, box: 1800 });
    expect(await getShow("nothing")).toBeUndefined();
  });

  it("lists coming films in the order in which they come", async () => {
    const all = await getFilms();
    const dates = comingAfter(all, from).map((film) => film.release);
    expect(dates).toEqual([...dates].sort());
    expect(all).toHaveLength(films.length);
  });
});
