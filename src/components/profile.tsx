"use client";

import { ArrowRight, LogOut, Trash2, UserRound } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { forgetMe, signOut } from "@/app/(site)/profile/actions";
import { isComing, opening, picture, type Film } from "@/lib/film";
import { leave, useMe } from "@/lib/me";
import { seatNames } from "@/lib/seats";
import { rupees } from "@/lib/site";
import { clock, dayAt, dayName, monthDay, rightNow } from "@/lib/time";
import { dropOrders, useTickets, type Ticket } from "@/lib/tickets";
import { GoogleButton } from "./google";
import { Install } from "./install";
import { Save } from "./save";
import { useSite } from "./site";

/** Everything about one visitor: what comes next, what they saved, saw and bought. */
export function Profile({
  films,
  playing,
}: {
  films: Film[];
  /** Films with a show in the next days. */
  playing: string[];
}) {
  const me = useMe();
  const tickets = useTickets();
  const { google, sample } = useSite();
  if (!me || !tickets) return <div className="min-h-[60vh]" />;
  // Google sends people back with it. Only the browser gets this far, so the page can be built ahead.
  const problem = new URLSearchParams(location.search).has("problem");
  const { person } = me;
  const today = dayAt(rightNow());
  const valid = tickets.filter(({ gone }) => !gone);
  const coming = valid
    .filter(({ day }) => day >= today)
    .sort((a, b) => (a.day + a.time).localeCompare(b.day + b.time));
  const seen = valid
    .filter(({ day }) => day < today)
    .sort((a, b) => b.day.localeCompare(a.day));
  const saved = me.saved.flatMap(
    (slug) => films.find((film) => film.slug === slug) ?? [],
  );
  const bought = [...tickets].sort((a, b) =>
    (b.day + b.time).localeCompare(a.day + a.time),
  );

  return (
    <>
      <div className="flex items-center gap-4 md:gap-6">
        <span className="bg-raised text-ember font-display grid size-16 shrink-0 place-content-center overflow-hidden rounded-full text-3xl font-bold md:size-24">
          {person?.picture ? (
            <Image src={person.picture} alt="" width={96} height={96} />
          ) : person ? (
            person.name[0].toUpperCase()
          ) : (
            <UserRound className="size-9" strokeWidth={1.6} aria-hidden />
          )}
        </span>
        <div className="min-w-0">
          <h1 className="text-[clamp(2rem,1.4rem+3vw,4rem)] font-extrabold tracking-[-0.04em]">
            {person ? `Hello, ${person.name.split(" ")[0]}.` : "Your profile."}
          </h1>
          <p className={`text-soft mt-1 ${person ? "truncate" : ""}`}>
            {person ? person.email : "Saved on this device, without an account."}
          </p>
        </div>
      </div>
      {!person && (google || sample) && (
        <div className="bg-panel mt-7 grid max-w-2xl gap-5 rounded-3xl p-6 md:flex md:items-center md:justify-between md:p-7">
          <p className="max-w-xs leading-relaxed">
            Sign in, and your tickets and films are on every device you use.
          </p>
          <GoogleButton />
        </div>
      )}
      {problem && (
        <p role="alert" className="mt-4 text-[#ff8ba5]">
          Signing in did not work. Please try again.
        </p>
      )}

      {coming.length > 0 && (
        <Part title="Coming up" more={{ href: "/tickets", label: "Show the codes" }}>
          <ul className="grid gap-3 md:grid-cols-2">
            {coming.map((ticket) => (
              <Row key={ticket.code} ticket={ticket} today={today} />
            ))}
          </ul>
        </Part>
      )}

      <Part title="Watch later">
        {saved.length ? (
          <ul className="rail md:gap-5">
            {saved.map((film) => (
              <li key={film.slug} className="relative w-[9.5rem] md:w-48">
                <Link href={`/movies/${film.slug}`} className="block">
                  <Image
                    src={picture(film, "poster")}
                    alt=""
                    width={720}
                    height={1080}
                    sizes="192px"
                    className="aspect-2/3 w-full rounded-xl object-cover"
                  />
                  <span className="mt-3 block leading-snug font-medium">
                    {film.title}
                  </span>
                  <span
                    className={`text-[14.5px] ${playing.includes(film.slug) ? "text-glow" : "text-soft"}`}
                  >
                    {playing.includes(film.slug)
                      ? "On now"
                      : isComing(film, today)
                        ? film.release
                          ? `Opens ${opening(film)}`
                          : "Coming soon"
                        : "Not on at the moment"}
                  </span>
                </Link>
                <Save film={film} className="absolute top-1.5 right-1.5" />
              </li>
            ))}
          </ul>
        ) : (
          <Empty href="/movies#soon" label="Look at the films">
            Tap the bookmark on a film, and it waits for you here.
          </Empty>
        )}
      </Part>

      {seen.length > 0 && (
        <Part title="Movies you have seen">
          <ul className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-5">
            {seen.map(({ code, film, day }) => (
              <li key={code}>
                <Link href={`/movies/${film.slug}`}>
                  <span className="relative block aspect-video overflow-hidden rounded-xl">
                    <Image
                      src={film.wide}
                      alt=""
                      fill
                      sizes="(max-width: 767px) 50vw, 280px"
                      className="object-cover"
                      style={{ objectPosition: film.focus }}
                    />
                  </span>
                  <span className="mt-2.5 block leading-snug font-medium">
                    {film.title}
                  </span>
                  <span className="text-soft text-[14.5px]">
                    {monthDay(day)} {day.slice(0, 4)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Part>
      )}

      {bought.length > 0 && (
        <Part title="What you bought">
          <ul className="divide-line border-line divide-y border-y">
            {bought.map((ticket) => {
              const { code, order, film, day, seats, total, due, gone, sample } = ticket;
              const line = (
                <>
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{film.title}</span>
                    <span className="text-soft block truncate text-[14.5px]">
                      {monthDay(day, true)}, {seatNames(seats.map((id) => ({ id })))},{" "}
                      {code}
                    </span>
                  </span>
                  <span className="text-right">
                    <span className="block font-medium tabular-nums">
                      {rupees(total)}
                    </span>
                    <span
                      className={`block text-[14.5px] ${gone ? "text-[#ff8ba5]" : due ? "text-glow" : "text-soft"}`}
                    >
                      {gone
                        ? "Cancelled"
                        : due
                          ? "To pay at the counter"
                          : sample
                            ? "Sample"
                            : "Paid"}
                    </span>
                  </span>
                </>
              );
              const box = "flex min-h-16 items-center justify-between gap-5 py-3";
              return (
                <li key={code}>
                  {order ? (
                    <Link href={`/order/${order}`} className={box}>
                      {line}
                    </Link>
                  ) : (
                    <div className={box}>{line}</div>
                  )}
                </li>
              );
            })}
          </ul>
        </Part>
      )}

      <Install />

      {person && <Account />}
    </>
  );
}

const Row = ({ ticket, today }: { ticket: Ticket; today: string }) => (
  <li>
    <Link
      href="/tickets"
      className="bg-panel hover:bg-raised flex items-center gap-4 overflow-hidden rounded-2xl pr-4 transition-colors"
    >
      <span className="relative h-28 w-32 shrink-0 md:w-44">
        <Image
          src={ticket.film.wide}
          alt=""
          fill
          sizes="176px"
          className="object-cover"
          style={{ objectPosition: ticket.film.focus }}
        />
      </span>
      <span className="min-w-0 flex-1 py-3">
        <span className="font-display block truncate text-xl font-bold">
          {ticket.film.title}
        </span>
        <span className="block">
          {dayName(ticket.day, today)}, {clock(ticket.time)}
        </span>
        <span className="text-soft block truncate text-[15px]">
          {ticket.cinema.short}, {seatNames(ticket.seats.map((id) => ({ id })))}
        </span>
      </span>
    </Link>
  </li>
);

function Part({
  title,
  more,
  children,
}: {
  title: string;
  more?: { href: string; label: string };
  children: React.ReactNode;
}) {
  return (
    <section className="mt-14 md:mt-20">
      <div className="mb-5 flex items-baseline justify-between gap-5">
        <h2 className="text-[1.75rem] md:text-4xl">{title}</h2>
        {more && (
          <Link
            href={more.href}
            className="hover:text-glow inline-flex min-h-11 items-center gap-1.5 font-medium"
          >
            {more.label} <ArrowRight className="size-4" aria-hidden />
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

const Empty = ({
  href,
  label,
  children,
}: {
  href: string;
  label: string;
  children: string;
}) => (
  <div className="border-line flex flex-wrap items-center justify-between gap-5 rounded-3xl border border-dashed p-6">
    <p className="text-soft">{children}</p>
    <Link href={href} className="ghost">
      {label}
    </Link>
  </div>
);

function Account() {
  const [busy, setBusy] = useState(false);
  const end = async (action: () => Promise<void>, keep = false) => {
    setBusy(true);
    try {
      await action();
      leave();
      // Somebody who deletes the profile still needs the tickets.
      if (!keep) dropOrders();
      scrollTo(0, 0);
    } catch {
      alert("There is no connection right now. Please try again.");
    }
    setBusy(false);
  };
  return (
    <div className="mt-16 flex flex-wrap gap-3">
      <button
        type="button"
        disabled={busy}
        onClick={() => end(signOut)}
        className="ghost"
      >
        <LogOut className="size-[18px]" aria-hidden /> Sign out
      </button>
      <button
        type="button"
        disabled={busy}
        onClick={() =>
          confirm(
            "Delete your profile? Your saved films go. Your tickets stay on this device.",
          ) && end(forgetMe, true)
        }
        className="text-soft hover:text-text inline-flex min-h-12 items-center gap-2 px-4"
      >
        <Trash2 className="size-[18px]" aria-hidden /> Delete my profile
      </button>
    </div>
  );
}
