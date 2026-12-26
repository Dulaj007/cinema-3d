import { cinema } from "../data/cinema";

const stamp = (time: number) => new Date(time).toISOString().replace(/[-:]|\.\d+/g, "");
const escape = (text: string) => text.replace(/[\\;,]/g, "\\$&").replace(/\n/g, "\\n");

export interface Entry {
  id: string;
  title: string;
  note: string;
  start: number;
  end: number;
}

/** A calendar entry that every phone understands. It reminds two hours before. */
export function calendar({ id, title, note, start, end }: Entry): string {
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Misty Lite//Tickets//EN",
    "BEGIN:VEVENT",
    `UID:${id}@misty-lite`,
    `DTSTAMP:${stamp(Date.now())}`,
    `DTSTART:${stamp(start)}`,
    `DTEND:${stamp(end)}`,
    `SUMMARY:${escape(title)}`,
    `DESCRIPTION:${escape(note)}`,
    `LOCATION:${escape([cinema.name, ...cinema.address].join(", "))}`,
    `GEO:${cinema.geo.lat};${cinema.geo.lng}`,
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
    download: "misty-lite.ics",
  });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
