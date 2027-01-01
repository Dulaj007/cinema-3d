"use client";

import { Printer } from "lucide-react";
import { QR_SIZE, qrPath } from "@/lib/qr";
import { seatNames, type Line } from "@/lib/seats";
import { rupees } from "@/lib/site";
import { clock, monthDay, weekday } from "@/lib/time";
import type { Ticket } from "@/lib/tickets";

/** A ticket for a receipt printer, 72 mm wide. Only this is printed, see globals.css. */
export function Paper({
  ticket,
  lines,
  site,
}: {
  ticket: Ticket;
  lines: Line[];
  site: string;
}) {
  const { code, sample, day, time } = ticket;
  return (
    <article className="paper w-[19rem] max-w-full rounded-lg bg-white p-5 text-black">
      <p className="text-center text-[15px] font-semibold">{site}</p>
      <p className="text-center text-[13px]">{ticket.cinema.name}</p>
      <h2 className="mt-3 text-center text-2xl">{ticket.film.title}</h2>
      <p className="mt-1 text-center font-semibold">
        {weekday(day)} {monthDay(day)}, {clock(time)}
      </p>
      <p className="mt-3 text-center text-[15px]">{ticket.hall}</p>
      <p className="font-display text-center text-3xl font-bold">
        {seatNames(ticket.seats.map((id) => ({ id })))}
      </p>
      <svg
        viewBox={`-1 -1 ${QR_SIZE + 2} ${QR_SIZE + 2}`}
        role="img"
        aria-label="QR code of the ticket"
        className="mx-auto mt-3 w-36"
        shapeRendering="crispEdges"
      >
        <path d={qrPath(`${sample ? "SAMPLE " : ""}${code} ${day} ${time}`)} />
      </svg>
      <p className="mt-1 text-center font-semibold tabular-nums">{code}</p>
      <ul className="mt-3 border-t border-dashed border-black/40 pt-3 text-[14px]">
        {lines.map(({ label, count, amount }) => (
          <li key={label} className="flex justify-between">
            <span>
              {count} {label}
            </span>
            <span className="tabular-nums">{rupees(amount)}</span>
          </li>
        ))}
        <li className="flex justify-between font-semibold">
          <span>Total</span>
          <span className="tabular-nums">{rupees(ticket.total)}</span>
        </li>
      </ul>
      {sample && (
        <p className="mt-3 text-center text-[14px] font-semibold">
          Sample. Not valid for entry.
        </p>
      )}
    </article>
  );
}

export const Print = () => (
  <button type="button" onClick={() => print()} className="ghost">
    <Printer className="size-5" aria-hidden /> Print
  </button>
);
