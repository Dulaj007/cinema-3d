import { addDays, clock, dayAt, dayNumber, moment, timeAt, toTime } from "./time";

/** Reads "19:30", "7.30 pm" or "10am". Empty when it is not a time. */
export function readTime(text: string): string {
  const [, h, m = "0", half] =
    text
      .trim()
      .toLowerCase()
      .match(/^(\d{1,2})(?:[:.](\d{2}))?\s*([ap])?\.?m?\.?$/) ?? [];
  let hour = Number(h);
  const minute = Number(m);
  if (!h || minute > 59 || hour > 23 || (half && (hour < 1 || hour > 12))) return "";
  if (half === "p" && hour < 12) hour += 12;
  if (half === "a" && hour === 12) hour = 0;
  return toTime(hour * 60 + minute);
}

/** "10:30, 2 pm, 19.30" in order, and what cannot be read. */
export function readTimes(text: string): { times: string[]; wrong: string[] } {
  const parts = text
    .split(/[,;\n]+/)
    .map((part) => part.trim())
    .filter(Boolean);
  const times = [...new Set(parts.map(readTime).filter(Boolean))].sort();
  return { times, wrong: parts.filter((part) => !readTime(part)) };
}

/** Every chosen weekday between two days. 0 is Sunday. */
export function daysBetween(
  from: string,
  to: string,
  weekdays: readonly number[],
): string[] {
  const count = Math.min(120, dayNumber(to) - dayNumber(from) + 1);
  return Array.from({ length: Math.max(0, count) }, (_, i) => addDays(from, i)).filter(
    (day) => weekdays.includes((dayNumber(day) + 4) % 7),
  );
}

/** A time during which a hall is in use, as milliseconds. */
export interface Busy {
  starts: number;
  /** End of the film. The cleaning comes after it. */
  ends: number;
  title: string;
}

/** The film that keeps somebody from using a hall, if there is one. */
export const clash = (
  wanted: Pick<Busy, "starts" | "ends">,
  busy: readonly Busy[],
  /** Minutes. */
  cleaning: number,
): Busy | undefined =>
  busy.find(
    (other) =>
      wanted.starts < other.ends + cleaning * 60_000 &&
      other.starts < wanted.ends + cleaning * 60_000,
  );

/** Which times fit into a hall, and what is in the way of the others. */
export function plan({
  days,
  times,
  minutes,
  cleaning,
  busy,
  title,
  now,
}: {
  days: readonly string[];
  times: readonly string[];
  /** From the start to the end of the film, trailers included. */
  minutes: number;
  cleaning: number;
  busy: readonly Busy[];
  title: string;
  now: number;
}): { fits: Busy[]; left: string[] } {
  const all = [...busy];
  const fits: Busy[] = [];
  const left: string[] = [];
  for (const day of days)
    for (const time of times) {
      const starts = moment(day, time);
      const wanted = { starts, ends: starts + minutes * 60_000, title };
      const other = clash(wanted, all, cleaning);
      const when = `${day.slice(8)}.${day.slice(5, 7)}. ${clock(time)}`;
      if (starts <= now) left.push(`${when}: already over`);
      else if (other)
        left.push(
          `${when}: ${other.title} is on from ${clock(timeAt(other.starts))} to ${clock(timeAt(other.ends))}${dayAt(other.starts) === day ? "" : " the day before"}`,
        );
      else {
        all.push(wanted);
        fits.push(wanted);
      }
    }
  return { fits, left };
}
