import type { Cinema } from "./cinema";

const stamp = (time: number) => new Date(time).toISOString().replace(/[-:]|\.\d+/g, "");
const escape = (text: string) => text.replace(/[\\;,]/g, "\\$&").replace(/\n/g, "\\n");

export interface Entry {
  id: string;
  title: string;
  note: string;
  start: number;
  end: number;
  cinema: Pick<Cinema, "name" | "address" | "lat" | "lng">;
}

/** A calendar entry that every phone understands. It reminds two hours before. */
export function calendar({ id, title, note, start, end, cinema }: Entry): string {
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Cinema 3D//Tickets//EN",
    "BEGIN:VEVENT",
    `UID:${id}@cinema-3d`,
    `DTSTAMP:${stamp(Date.now())}`,
    `DTSTART:${stamp(start)}`,
    `DTEND:${stamp(end)}`,
    `SUMMARY:${escape(title)}`,
    `DESCRIPTION:${escape(note)}`,
    `LOCATION:${escape([cinema.name, ...cinema.address].join(", "))}`,
    ...(cinema.lat && cinema.lng ? [`GEO:${cinema.lat};${cinema.lng}`] : []),
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `DESCRIPTION:${escape(title)}`,
    "TRIGGER:-PT2H",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
}

export function saveCalendar(entry: Entry) {
  const url = URL.createObjectURL(new Blob([calendar(entry)], { type: "text/calendar" }));
  const link = Object.assign(document.createElement("a"), {
    href: url,
    download: "film.ics",
  });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
