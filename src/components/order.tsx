"use client";

import { Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { count } from "@/lib/count";
import type { Status } from "@/lib/orders";
import { seatNames } from "@/lib/seats";
import { rupees, tel } from "@/lib/site";
import { keepTicket, updateTicket, type Ticket } from "@/lib/tickets";
import { useMe } from "@/lib/me";
import { send } from "./booking/booking";
import { GoogleButton } from "./google";
import { Heading } from "./sections";
import { useSite } from "./site";
import { TicketCard } from "./ticket";

interface Props {
  ticket: Ticket;
  status: Status;
  /** Until when the seats are kept. */
  until?: number;
  phone: string;
  /** "payment" or "cancel", when somebody comes back from the payment page. */
  from?: string;
  /** What the bank said. */
  problem: string;
  pay?: {
    page?: string;
    form?: { action: string; fields: Record<string, string> };
  };
}

/** One order: the ticket when it is paid, and the way there when it is not. */
export function OrderView(props: Props) {
  const { ticket, status, phone, from } = props;
  const good = status === "paid" || status === "booked";
  const me = useMe();
  const { google } = useSite();
  useEffect(() => {
    // The ticket belongs on the phone, so that it opens at the entrance without a connection.
    if (good) keepTicket(ticket);
    else updateTicket(ticket);
  }, [ticket, good]);
  useEffect(() => {
    if (good && from === "payment") count("done", ticket.film.slug);
  }, [good, from, ticket.film.slug]);

  if (status === "held") return <Waiting {...props} />;
  if (good)
    return (
      <div className="grid justify-items-center gap-8 md:justify-items-start lg:grid-cols-[1fr_24rem] lg:gap-16">
        <div className="w-full lg:sticky lg:top-32 lg:self-start">
          <Heading
            as="h1"
            title={
              from === "payment"
                ? "Paid. Enjoy the film."
                : status === "booked"
                  ? "Your seats are kept."
                  : "Your ticket"
            }
          >
            {status === "booked"
              ? `Please pay ${rupees(ticket.total)} at the counter before the time on the ticket.`
              : "It is saved on this device now, under My tickets."}
          </Heading>
        </div>
        <div className="grid w-full justify-items-center md:justify-items-start lg:row-span-2">
          <TicketCard ticket={ticket} fresh />
        </div>
        {google && me && !me.person && (
          <div className="w-full max-w-sm">
            <p className="text-soft mb-4">
              Sign in, and this ticket is on every device you use.
            </p>
            <GoogleButton to={`/order/${ticket.order}`} />
          </div>
        )}
      </div>
    );

  const words = {
    expired: ["The time is over.", "Nobody paid in time, so the seats are free again."],
    cancelled: ["This order is cancelled.", "Nothing was charged."],
    refund: [
      "You get your money back.",
      `This order was cancelled or came too late. We pay back ${rupees(ticket.total)}.`,
    ],
    refunded: ["Your money is back.", `${rupees(ticket.total)} were paid back to you.`],
  }[status as "expired" | "cancelled" | "refund" | "refunded"];
  return (
    <>
      <Heading as="h1" title={words[0]}>
        {words[1]}
      </Heading>
      <p className="text-faint mt-4">
        {ticket.film.title}, {seatNames(ticket.seats.map((id) => ({ id })))}, order{" "}
        {ticket.code}
      </p>
      <div className="mt-7 flex flex-wrap gap-3">
        <Link href={`/movies/${ticket.film.slug}`} className="cta">
          Book again
        </Link>
        {phone && (
          <a href={tel(phone)} className="ghost">
            Call {phone}
          </a>
        )}
      </div>
    </>
  );
}

/** Not paid yet: either the bank needs a moment, or the visitor came back without paying. */
function Waiting({ ticket, until = 0, from, problem, pay }: Props) {
  const router = useRouter();
  const [now, setNow] = useState<number>();
  const [asked, setAsked] = useState(0);
  const waiting = from === "payment" && asked < 25;

  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, []);
  // PayHere tells our server, usually within seconds. This page only has to look.
  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(() => {
      router.refresh();
      setAsked(asked + 1);
    }, 2500);
    return () => clearTimeout(timer);
  }, [waiting, asked, router]);
  const left = now ? Math.max(0, Math.round((until - now) / 1000)) : undefined;
  useEffect(() => {
    if (left === 0) router.refresh();
  }, [left, router]);

  if (waiting)
    return (
      <div className="grid min-h-[50vh] place-content-center justify-items-center gap-5 text-center">
        <Loader2 className="text-ember size-10 animate-spin" aria-hidden />
        <h1 className="text-3xl md:text-4xl">Waiting for the bank</h1>
        <p className="text-soft max-w-sm" role="status">
          This takes a few seconds. Please leave the page open.
        </p>
      </div>
    );
  return (
    <>
      <Heading
        as="h1"
        title={from === "payment" ? "Still waiting for the bank." : "Not paid yet."}
      >
        {from === "payment"
          ? "When the payment has worked, your ticket appears here. You can open this page again at any time."
          : `We keep ${seatNames(ticket.seats.map((id) => ({ id })))} for you.`}
      </Heading>
      {problem && <p className="mt-4 text-[#ff8ba5]">{problem}</p>}
      {left !== undefined && (
        <p className="font-display mt-6 text-5xl font-bold tabular-nums" role="timer">
          {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
        </p>
      )}
      <div className="mt-7 flex flex-wrap gap-3">
        {pay?.page ? (
          <Link href={pay.page} className="cta">
            Pay {rupees(ticket.total)}
          </Link>
        ) : (
          pay?.form && (
            <button type="button" onClick={() => send(pay.form!)} className="cta">
              Pay {rupees(ticket.total)}
            </button>
          )
        )}
        <Link href={`/book/${ticket.show}`} className="ghost">
          Other seats
        </Link>
      </div>
    </>
  );
}
