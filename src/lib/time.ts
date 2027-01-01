/**
 * Dates and times of the cinemas. Sri Lanka is always five and a half hours ahead of UTC, so
 * this needs no time zone data, and a phone that is set to another country shows the same.
 * A day is "2026-12-26", a time is "19:30".
 */

const OFFSET = 5.5 * 60 * 60 * 1000;
const DAY = 24 * 60 * 60 * 1000;
const WEEKDAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];
const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const two = (n: number) => String(n).padStart(2, "0");
const parse = (day: string) => new Date(`${day}T00:00:00Z`);

/** The moment a page is built. The browser corrects it later, see useNow(). */
export const rightNow = () => Date.now();

/** The day in Sri Lanka at a moment. */
export const dayAt = (now: number) => new Date(now + OFFSET).toISOString().slice(0, 10);

/** What the clock in the cinema shows at a moment. */
export const timeAt = (now: number) => new Date(now + OFFSET).toISOString().slice(11, 16);

export const addDays = (day: string, count: number) =>
  new Date(parse(day).getTime() + count * DAY).toISOString().slice(0, 10);

/** Days since 1970, to count with. */
export const dayNumber = (day: string) => Math.round(parse(day).getTime() / DAY);

/** The moment when the clock in the cinema shows this time. */
export const moment = (day: string, time: string) =>
  new Date(`${day}T${time}:00Z`).getTime() - OFFSET;

export const isDay = (text: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(text) &&
  !Number.isNaN(parse(text).getTime()) &&
  parse(text).toISOString().startsWith(text);

/** 570 becomes "09:30". */
export const toTime = (minutes: number) =>
  `${two(Math.floor(minutes / 60) % 24)}:${two(minutes % 60)}`;
export const toMinutes = (time: string) =>
  Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));

/** "19:30" becomes "7:30 PM". */
export function clock(time: string) {
  const hour = Number(time.slice(0, 2));
  return `${hour % 12 || 12}:${time.slice(3, 5)} ${hour < 12 ? "AM" : "PM"}`;
}

/** "26 December", or "26 Dec". */
export function monthDay(day: string, short = false) {
  const date = parse(day);
  const month = MONTHS[date.getUTCMonth()];
  return `${date.getUTCDate()} ${short ? month.slice(0, 3) : month}`;
}

/** "Saturday", or "Sat". */
export const weekday = (day: string, short = false) =>
  WEEKDAYS[parse(day).getUTCDay()].slice(0, short ? 3 : undefined);

/** 0 is Sunday. */
export const weekdayNumber = (day: string) => parse(day).getUTCDay();

/** "Today", "Tomorrow" or "Sat 2 Jan". */
export function dayName(day: string, today: string) {
  const ahead = dayNumber(day) - dayNumber(today);
  if (ahead === 0) return "Today";
  if (ahead === 1) return "Tomorrow";
  return `${weekday(day, true)} ${monthDay(day, true)}`;
}

/** 150 becomes "2h 30m". */
export const length = (minutes: number) =>
  `${Math.floor(minutes / 60)}h${minutes % 60 ? ` ${minutes % 60}m` : ""}`;
