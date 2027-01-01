"use client";

import { CalendarPlus, MapPin, Popcorn, Share2, Trash2 } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { freshen } from "@/app/(site)/tickets/actions";
import { layoutOf } from "@/hall/layout";
import { saveCalendar } from "@/lib/ics";
import { QR_SIZE, qrPath } from "@/lib/qr";
import { seatNames } from "@/lib/seats";
import { SERVING, rupees } from "@/lib/site";
import { dropTicket, updateTicket, useTickets, type Ticket } from "@/lib/tickets";
import { clock, dayAt, moment, monthDay, rightNow, timeAt, weekday } from "@/lib/time";
import { HallPlan } from "./hall-plan";
import { useSite } from "./site";

export function TicketCard({ ticket, fresh }: { ticket: Ticket; fresh?: boolean }) {
  const { film, cinema, sample } = ticket;
  const { food } = useSite();
  const card = useRef<HTMLElement>(null);
  useEffect(() => {
    if (fresh) card.current?.focus({ preventScroll: true });
  }, [fresh]);

  const start = moment(ticket.day, ticket.time);
  const end = moment(ticket.day, ticket.ends);
  const seats = `${ticket.seats.length === 1 ? "Seat" : "Seats"} ${seatNames(ticket.seats.map((id) => ({ id })))}`;
  const text = `${film.title}, ${weekday(ticket.day)} ${monthDay(ticket.day)} at ${clock(ticket.time)}. ${seats}, ${[ticket.hall, cinema.name].join(", ")}.`;
  const share = async () => {
    const data = {
      title: film.title,
      text,
      url: `${location.origin}/movies/${film.slug}`,
    };
    if (navigator.share) await navigator.share(data).catch(() => {});
    else
      open(
        `https://wa.me/?text=${encodeURIComponent(`${text} ${data.url}`)}`,
        "_blank",
        "noopener",
      );
  };
  const action =
    "flex min-h-12 items-center justify-center gap-2 rounded-xl bg-panel px-3 text-[14.5px] font-medium hover:bg-raised";

  return (
    <article
      ref={card}
      tabIndex={-1}
      aria-label={`Ticket for ${film.title}`}
      className={`w-full max-w-sm outline-none ${fresh ? "pop" : ""}`}
      style={{ "--accent": film.accent } as React.CSSProperties}
    >
      <div className="ticket">
        <div className="relative aspect-[16/10] overflow-hidden rounded-t-3xl">
          <Image
            src={film.wide}
            alt=""
            fill
            sizes="384px"
            className="object-cover"
            style={{ objectPosition: film.focus }}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#f6eee4] via-[#f6eee400] via-55% to-[#0000]" />
        </div>
        <div className="px-6 pb-5">
          <h2 className="text-[2rem]">{film.title}</h2>
          <p className="mt-1 text-[15px] text-[#65565c]">
            {[cinema.short, ticket.hall, ticket.language].filter(Boolean).join(", ")}
          </p>
          <div className="mt-5 flex justify-between gap-4">
            <dl className="grid content-start gap-3.5 [&_dd]:font-semibold [&_dt]:text-[13px] [&_dt]:text-[#65565c]">
              <div>
                <dt>{weekday(ticket.day)}</dt>
                <dd className="font-display text-xl">{monthDay(ticket.day)}</dd>
              </div>
              <div>
                <dt>Film starts</dt>
                <dd className="font-display text-xl">{clock(ticket.time)}</dd>
              </div>
              <div>
                <dt>{ticket.seats.length === 1 ? "Seat" : "Seats"}</dt>
                <dd className="font-display text-xl">
                  {seatNames(ticket.seats.map((id) => ({ id })))}
                </dd>
              </div>
            </dl>
            <HallPlan
              layout={layoutOf(ticket.plan)}
              seats={ticket.seats}
              label={`Where your seats are: ${seats}`}
              className="h-44 shrink-0 rounded-xl bg-[#241b29] p-2"
            />
          </div>
        </div>
        {ticket.food && !ticket.gone && (
          <p className="flex items-start gap-3 px-6 pb-5 text-[15px] leading-snug">
            <Popcorn className="mt-0.5 size-5 shrink-0 text-[#b3441c]" aria-hidden />
            <span>
              <strong className="font-semibold">{ticket.food}</strong>
              <span className="block text-[14px] text-[#65565c]">
                {ticket.served ? "You have it already." : SERVING[food.way].ticket}
              </span>
            </span>
          </p>
        )}
        <div className="flex items-center gap-5 border-t-2 border-dashed border-[#d9ccc0] px-6 py-5">
          <svg
            viewBox={`-1 -1 ${QR_SIZE + 2} ${QR_SIZE + 2}`}
            role="img"
            aria-label="QR code of the ticket"
            className="w-24 shrink-0"
            shapeRendering="crispEdges"
          >
            <path
              opacity={ticket.gone ? 0.15 : 1}
              d={qrPath(
                `${sample ? "SAMPLE " : ""}${ticket.code} ${ticket.day} ${ticket.time}`,
              )}
              fill="#1d1420"
            />
          </svg>
          <div className="min-w-0 text-[14px] leading-snug text-[#65565c]">
            <p className="font-display text-lg font-bold text-[#1d1420]">{ticket.code}</p>
            <p className="truncate">{ticket.name}</p>
            <p className={ticket.due ? "font-semibold text-[#1d1420]" : ""}>
              {ticket.due ? `To pay: ${rupees(ticket.due)}` : rupees(ticket.total)}
            </p>
            {ticket.due && ticket.until && (
              <p>Kept until {clock(timeAt(ticket.until))}</p>
            )}
            {ticket.gone && (
              <p className="mt-1.5 font-semibold text-[#b3243c]">Cancelled</p>
            )}
            {sample && !ticket.gone && (
              <p className="mt-1.5 font-semibold text-[#b3243c]">
                Sample. Not valid for entry.
              </p>
            )}
          </div>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() =>
            saveCalendar({
              id: ticket.code,
              title: `${film.title} at ${cinema.short}`,
              note: `${seats}. Ticket ${ticket.code}.${sample ? " Sample, not valid for entry." : ""}`,
              start,
              end,
              cinema,
            })
          }
          className={action}
        >
          <CalendarPlus className="size-[18px]" aria-hidden /> Calendar
        </button>
        <button type="button" onClick={share} className={action}>
          <Share2 className="size-[18px]" aria-hidden /> Tell friends
        </button>
        {cinema.directions && (
          <a href={cinema.directions} className={action}>
            <MapPin className="size-[18px]" aria-hidden /> Directions
          </a>
        )}
        <button
          type="button"
          onClick={() =>
            confirm("Remove this ticket from this phone?") && dropTicket(ticket.code)
          }
          className={action}
        >
          <Trash2 className="size-[18px]" aria-hidden /> Remove
        </button>
      </div>
    </article>
  );
}

/** All tickets on this phone: the coming ones first, the old ones below. */
export function MyTickets() {
  const tickets = useTickets();
  const looked = useRef(false);
  // The cinema may have moved or cancelled something. Without a connection the old ones stay.
  useEffect(() => {
    if (!tickets || looked.current) return;
    looked.current = true;
    const today = dayAt(Date.now());
    const keys = tickets.flatMap(({ order, day }) =>
      order && day >= today ? order : [],
    );
    if (keys.length)
      freshen(keys)
        .then((list) => list.forEach(updateTicket))
        .catch(() => {});
  }, [tickets]);
  if (!tickets) return <div className="min-h-[50vh]" />;
  const fresh = new URLSearchParams(location.search).get("new");
  const today = dayAt(rightNow());
  const coming = tickets
    .filter((ticket) => ticket.day >= today)
    .sort(
      (a, b) =>
        Number(b.code === fresh) - Number(a.code === fresh) ||
        (a.day + a.time).localeCompare(b.day + b.time),
    );
  const past = tickets.filter((ticket) => ticket.day < today);

  if (!tickets.length)
    return (
      <div className="bg-panel mt-10 max-w-md rounded-3xl p-7 md:p-9">
        <h2 className="text-2xl">No tickets on this phone yet</h2>
        <p className="text-soft mt-2">
          Pick a film and a seat. The ticket waits for you here.
        </p>
        <Link href="/schedule" className="cta mt-6">
          See the times
        </Link>
      </div>
    );
  return (
    <>
      <div className="mt-8 grid justify-items-center gap-x-8 gap-y-12 md:grid-cols-2 md:justify-items-start xl:grid-cols-3">
        {coming.map((ticket) => (
          <TicketCard key={ticket.code} ticket={ticket} fresh={ticket.code === fresh} />
        ))}
      </div>
      {past.length > 0 && (
        <section className="mt-16">
          <h2 className="text-2xl">Movies you have seen</h2>
          <ul className="divide-line mt-4 divide-y">
            {past.map((ticket) => (
              <li
                key={ticket.code}
                className="flex items-center justify-between gap-4 py-3.5"
              >
                <span>
                  {ticket.film.title}
                  <span className="text-soft block text-sm">
                    {monthDay(ticket.day)}, {ticket.seats.join(", ")}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => dropTicket(ticket.code)}
                  className="text-soft hover:text-text min-h-11 px-3"
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
