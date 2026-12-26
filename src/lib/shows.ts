import { films, type Film } from "../data/films";
import { SEATS, viewFrom, type Seat } from "../hall/layout";
import { addDays, dayAt, dayNumber, moment, toTime } from "./time";

/**
 * The programme. These are sample times until the cinema connects its own (docs/GO-LIVE.md):
 * replace showsOn() and takenSeats(), and the rest of the site stays as it is.
 */
export interface Show {
  /** "2026-12-26-1930" */
  id: string;
  film: string;
  day: string;
  time: string;
  /** End of the film, without the time to leave. */
  ends: string;
  language: string;
}

const OPENS = 10.5 * 60;
const LAST_START = 21.25 * 60;
/** Trailers before the film, and time to clean the hall after it. */
const TRAILERS = 10;
const CLEANING = 20;
/** One screen: more films than this and nobody finds a time that fits. */
const FILMS_A_DAY = 3;

/** Days that can be booked, today included. */
export const DAYS_AHEAD = 7;

export const playingOn = (day: string): Film[] =>
  films.filter((film) => film.release <= day && film.runtime).slice(0, FILMS_A_DAY);

export const comingAfter = (day: string): Film[] =>
  films.filter((film) => film.release > day).reverse();

/** All shows of a day. There is one hall, so a film can only start when the one before is over. */
export function showsOn(day: string): Show[] {
  const playing = playingOn(day);
  const shows: Show[] = [];
  if (!playing.length) return shows;
  const turn = dayNumber(day);
  for (let start = OPENS, i = 0; start <= LAST_START; i++) {
    const film = playing[(turn + i + 1) % playing.length];
    const ends = start + TRAILERS + film.runtime!;
    const time = toTime(start);
    shows.push({
      id: `${day}-${time.replace(":", "")}`,
      film: film.slug,
      day,
      time,
      ends: toTime(ends),
      language: film.languages[(turn + i) % film.languages.length],
    });
    start = Math.ceil((ends + CLEANING) / 15) * 15;
  }
  return shows;
}

/** The coming week. */
export function programme(
  now: number,
  days = DAYS_AHEAD,
): { day: string; shows: Show[] }[] {
  const today = dayAt(now);
  return Array.from({ length: days }, (_, i) => addDays(today, i)).map((day) => ({
    day,
    shows: showsOn(day),
  }));
}

export function findShow(id: string): Show | undefined {
  const day = id.slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}-\d{4}$/.test(id) && !Number.isNaN(Date.parse(day))
    ? showsOn(day).find((show) => show.id === id)
    : undefined;
}

export const startsAt = (show: Show) => moment(show.day, show.time);
export const isOver = (show: Show, now: number) => now >= startsAt(show);

/** Numbers between 0 and 1 that are the same for everybody who asks for the same show. */
function dice(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507) + 0x6d2b79f5;
    return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
  };
}

/** How good every seat is does not change, so it is worked out once. */
const SCORES = SEATS.map((seat) => viewFrom(seat).score);

/** Sample of the seats that somebody else has already booked: groups, and the good places first. */
export function takenSeats(show: Show): Set<string> {
  const roll = dice(show.id);
  const hour = Number(show.time.slice(0, 2));
  const weekend = [0, 6].includes((dayNumber(show.day) + 4) % 7);
  const busy =
    (hour >= 18 ? 0.42 : hour >= 14 ? 0.26 : 0.12) *
    (weekend ? 1.35 : 1) *
    (0.7 + roll() * 0.7);
  const goal = Math.round(Math.min(0.9, busy) * SEATS.length);
  const taken = new Set<string>();
  for (let tries = 0; taken.size < goal && tries < 4000; tries++) {
    const i = Math.floor(roll() * SEATS.length);
    if (roll() > SCORES[i] ** 1.4 + 0.05 || taken.has(SEATS[i].id)) continue;
    const seat = SEATS[i];
    const together = seat.kind === "box" ? 2 : 2 + Math.floor(roll() ** 2 * 4);
    let group: Seat[];
    if (seat.box) group = SEATS.filter((s) => s.box === seat.box);
    else
      group = SEATS.slice(i, i + together).filter(
        (s) => s.row === seat.row && s.number > 8 === seat.number > 8,
      );
    for (const s of group) taken.add(s.id);
  }
  return taken;
}

export type Room = "free" | "few" | "full";

/** Whether it is worth hurrying. */
export function roomLeft(show: Show): Room {
  const left = SEATS.length - takenSeats(show).size;
  return left < 2 ? "full" : left < SEATS.length * 0.35 ? "few" : "free";
}
