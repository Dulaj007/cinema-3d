import type { FilmRow } from "../db/schema";
import { viewFrom, type Layout, type Seat } from "../hall/layout";
import { dayNumber, toTime } from "./time";

/**
 * Sample times and sample visitors, for a site that has no real ones yet. They follow the rules
 * of a real hall, and they are the same for everybody who asks.
 */

const OPENS = 10.5 * 60;
const LAST_START = 21.25 * 60;
/** Trailers before the film. */
const TRAILERS = 10;
/** One screen: more films than this and nobody finds a time that fits. */
const FILMS_A_DAY = 3;

export interface SampleShow {
  film: string;
  time: string;
  /** Minutes from the start to the end of the film. */
  length: number;
  language: string;
}

/** A whole day in one hall. A film can only start when the one before is over. */
export function sampleDay(
  day: string,
  films: Pick<FilmRow, "slug" | "release" | "runtime" | "languages">[],
  cleaning: number,
  /** Halls next to each other do not show the same film at the same time. */
  shift = 0,
): SampleShow[] {
  const playing = films
    .filter((film) => film.release && film.release <= day && film.runtime)
    .sort((a, b) => b.release.localeCompare(a.release))
    .slice(0, FILMS_A_DAY);
  const shows: SampleShow[] = [];
  if (!playing.length) return shows;
  const turn = dayNumber(day) + shift;
  for (let start = OPENS + shift * 15, i = 0; start <= LAST_START; i++) {
    const film = playing[(turn + i + 1) % playing.length];
    const length = TRAILERS + film.runtime!;
    shows.push({
      film: film.slug,
      time: toTime(start),
      length,
      language: film.languages[(turn + i) % (film.languages.length || 1)] ?? "",
    });
    start = Math.ceil((start + length + cleaning) / 15) * 15;
  }
  return shows;
}

/** Numbers between 0 and 1 that are the same for everybody who asks for the same show. */
function dice(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507) + 0x6d2b79f5;
    return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
  };
}

/** Seats that sample visitors have taken: groups, and the good places first. */
export function sampleCrowd(
  show: { id: string; day: string; time: string },
  { seats, screen }: Layout,
): Set<string> {
  const roll = dice(show.id);
  const hour = Number(show.time.slice(0, 2));
  const weekend = [0, 6].includes((dayNumber(show.day) + 4) % 7);
  const busy =
    (hour >= 18 ? 0.42 : hour >= 14 ? 0.26 : 0.12) *
    (weekend ? 1.35 : 1) *
    (0.7 + roll() * 0.7);
  const goal = Math.round(Math.min(0.9, busy) * seats.length);
  const scores = seats.map((seat) => viewFrom(seat, screen).score);
  const taken = new Set<string>();
  for (let tries = 0; taken.size < goal && tries < 4000; tries++) {
    const i = Math.floor(roll() * seats.length);
    if (roll() > scores[i] ** 1.4 + 0.05 || taken.has(seats[i].id)) continue;
    const seat = seats[i];
    const together = 2 + Math.floor(roll() ** 2 * 4);
    let group: Seat[];
    if (seat.box) group = seats.filter((s) => s.box === seat.box);
    else
      group = seats
        .slice(i, i + together)
        .filter((s, k) => s.row === seat.row && s.x - seat.x < (k + 0.5) * 0.6);
    for (const s of group) taken.add(s.id);
  }
  return taken;
}
