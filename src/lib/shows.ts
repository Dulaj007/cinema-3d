import { addDays, dayAt, moment } from "./time";

export type Room = "free" | "few" | "full";

/** One time of one film, as the site shows it. */
export interface Show {
  /** "misty-lite-1-20261226-1930" */
  id: string;
  cinema: string;
  hall: string;
  film: string;
  day: string;
  time: string;
  /** End of the film, without the time to leave. */
  ends: string;
  language: string;
  format: string;
  /** Whether it is worth hurrying. */
  room: Room;
}

export type Week = { day: string; shows: Show[] }[];

export const showId = (hall: string, day: string, time: string) =>
  `${hall}-${day.replaceAll("-", "")}-${time.replace(":", "")}`;

export const startsAt = (show: Pick<Show, "day" | "time">) => moment(show.day, show.time);
export const isOver = (show: Pick<Show, "day" | "time">, now: number) =>
  now >= startsAt(show);

/** Shows by day, with an empty entry for a day without any. */
export const weekOf = (shows: Show[], now: number, days: number): Week =>
  Array.from({ length: days }, (_, i) => addDays(dayAt(now), i)).map((day) => ({
    day,
    shows: shows.filter((show) => show.day === day),
  }));

export const inCinema = (week: Week, cinema: string): Week =>
  week.map(({ day, shows }) => ({
    day,
    shows: shows.filter((show) => show.cinema === cinema),
  }));

/** From how many seats are free. */
export const roomFor = (left: number, seats: number): Room =>
  left < 2 ? "full" : left < seats * 0.35 ? "few" : "free";
