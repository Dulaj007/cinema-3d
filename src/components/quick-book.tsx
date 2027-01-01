"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { useAnswer } from "@/lib/count";
import type { Film } from "@/lib/film";
import { isOver, type Week } from "@/lib/shows";
import { clock, dayAt, dayName, length } from "@/lib/time";
import { CinemaList, CinemaName } from "./cinema-switch";
import { Days } from "./now-showing";
import { Sheet } from "./sheet";
import { useSite, useWeek } from "./site";
import { Stub, useNow } from "./time";

type Short = Pick<Film, "slug" | "title" | "poster" | "accent" | "runtime" | "rating">;

/** What the window needs to know, see api/programme. */
export interface Programme {
  now: number;
  films: Short[];
  week: Week;
}

/** Open for all films (""), for one of them, or closed (null). */
let wanted: string | null = null;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
const want = (film: string | null) => {
  wanted = film;
  listeners.forEach((listener) => listener());
};

const FRESH = 60_000;
const OLD = 30 * 60_000;
let kept: { at: number; programme: Promise<Programme> } | undefined;

/** Asked for as soon as a finger touches the button, so that it is there when the window is. */
function programme() {
  if (!kept || Date.now() - kept.at > FRESH) {
    const answer = fetch("/api/programme").then((response) => {
      if (!response.ok) throw new Error(`Programme: ${response.status}`);
      return response.json() as Promise<Programme>;
    });
    // The next try asks again.
    answer.catch(() => (kept = undefined));
    kept = { at: Date.now(), programme: answer };
  }
  return kept.programme;
}

/** Leads to the times, and opens the window instead wherever there is JavaScript. */
export function BookButton({
  film,
  className,
  children,
}: {
  /** Chosen already. Without it, the film of the page somebody is on. */
  film?: string;
  className?: string;
  children: ReactNode;
}) {
  const path = usePathname();
  const chosen = film ?? path.match(/^\/movies\/([^/]+)$/)?.[1] ?? "";
  return (
    <Link
      href="/schedule"
      className={className}
      onPointerDown={() => void programme().catch(() => {})}
      onClick={(event) => {
        // A new tab is a wish of its own.
        if (event.metaKey || event.ctrlKey || event.shiftKey) return;
        event.preventDefault();
        want(chosen);
      }}
    >
      {children}
    </Link>
  );
}

/** Film, day and time in one window. One tap on a time leads to the seats. */
export function QuickBook() {
  const film = useSyncExternalStore(
    subscribe,
    () => wanted,
    () => null,
  );
  const path = usePathname();
  useEffect(() => want(null), [path]);
  return (
    <Sheet open={film !== null} onClose={() => want(null)} title="Book a seat">
      <Choices key={film} first={film ?? ""} />
    </Sheet>
  );
}

function Choices({ first }: { first: string }) {
  const [found, setFound] = useState<Programme | "failed">();
  useEffect(() => {
    let here = true;
    let again: number | undefined;
    const show = (answer: Programme) => here && setFound(answer);
    programme().then(
      (answer) => {
        show(answer);
        // The first visitor after a quiet night sees old times, and orders new ones with that.
        if (here && Date.now() - answer.now > OLD)
          again = window.setTimeout(() => {
            kept = undefined;
            programme().then(show, () => {});
          }, 2500);
      },
      () => here && setFound("failed"),
    );
    return () => {
      here = false;
      clearTimeout(again);
    };
  }, []);
  if (found === "failed")
    return (
      <div className="grid justify-items-start gap-5 py-4">
        <p className="text-soft">The times did not arrive. Is there a connection?</p>
        <Link href="/schedule" className="cta">
          Open all times
        </Link>
      </div>
    );
  return (
    // As high as it will be, so that nothing jumps under the thumb.
    <div className="min-h-[min(72dvh,32rem)]" aria-busy={!found}>
      {found ? <Chooser {...found} first={first} /> : <Waiting />}
    </div>
  );
}

/** The shape of what comes, for a slow connection. */
const Waiting = () => (
  <div aria-hidden className="animate-pulse">
    <div className="flex gap-3 py-1">
      {[0, 1, 2].map((i) => (
        <span key={i} className="bg-raised h-27 w-18 rounded-xl" />
      ))}
    </div>
    <div className="mt-4 flex gap-2">
      {[0, 1, 2].map((i) => (
        <span key={i} className="bg-raised h-11 w-24 rounded-full" />
      ))}
    </div>
    <span className="bg-raised mt-7 block h-6 w-44 rounded-lg" />
    <span className="bg-raised mt-4 block h-13 w-28 rounded-lg" />
  </div>
);

function Chooser({
  films,
  week: all,
  now: server,
  first,
}: Programme & { first: string }) {
  const { cinemas } = useSite();
  const now = useNow(server);
  const today = dayAt(now);
  const here = useWeek(all).map(({ day, shows }) => ({
    day,
    shows: shows.filter((show) => !isOver(show, now)),
  }));
  const playing = films.filter(({ slug }) =>
    here.some(({ shows }) => shows.some((show) => show.film === slug)),
  );
  const [picked, setPicked] = useState(first);
  const film = playing.find(({ slug }) => slug === picked);
  const week = here
    .map(({ day, shows }) => ({
      day,
      shows: shows.filter((show) => !film || show.film === film.slug),
    }))
    .filter(({ shows }) => shows.length);
  const [chosen, setChosen] = useState("");
  const { day, shows } = week.find((entry) => entry.day === chosen) ?? week[0] ?? {};
  const listed = playing.filter(({ slug }) => shows?.some((show) => show.film === slug));

  return (
    <>
      {cinemas.length > 1 && <Cinemas />}
      {!day && (
        <p className="text-soft py-4">There are no shows in the next seven days yet.</p>
      )}
      <ul aria-label="Film" className="rail -mx-5 gap-3 px-5 py-1">
        {playing.map(({ slug, title, poster, accent }) => (
          <li key={slug} style={{ "--accent": accent } as React.CSSProperties}>
            <button
              type="button"
              aria-pressed={slug === film?.slug}
              aria-label={title}
              // A second tap shows all films again.
              onClick={() => setPicked(slug === film?.slug ? "" : slug)}
              className={`block rounded-xl ring-2 ring-offset-2 ring-offset-[#16131b] transition-opacity ${
                slug === film?.slug
                  ? "ring-(--accent)"
                  : `ring-transparent ${film ? "opacity-50" : ""}`
              }`}
            >
              <Image
                src={poster || "/views/hall.webp"}
                alt=""
                width={72}
                height={108}
                sizes="72px"
                className="h-27 w-18 rounded-xl object-cover"
              />
            </button>
          </li>
        ))}
      </ul>
      {day && (
        <div className="mt-3">
          <Days
            days={week.map((entry) => entry.day)}
            value={day}
            today={today}
            onChange={setChosen}
          />
        </div>
      )}
      <ul className="mt-5 grid gap-6" aria-live="polite">
        {listed.map(({ slug, title, accent, runtime, rating }) => (
          <li key={slug} style={{ "--accent": accent } as React.CSSProperties}>
            <h3 className="text-xl">{title}</h3>
            <p className="text-soft mt-1 text-[14.5px]">
              {[runtime && length(runtime), rating].filter(Boolean).join(", ")}
            </p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {shows
                ?.filter((show) => show.film === slug)
                .map((show) => (
                  <Stub key={show.id} show={show} film={title} />
                ))}
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}

/** Which cinema, when there are several. Folded, because most people always visit the same. */
function Cinemas() {
  const [open, setOpen] = useState(false);
  return open ? (
    <div className="mb-4">
      <CinemaList onChoose={() => setOpen(false)} />
    </div>
  ) : (
    <CinemaName onChange={() => setOpen(true)} />
  );
}

/** The way to a seat on a phone, for as long as the times of the film are out of sight. */
export function BookBar({
  film,
  week: all,
  now: server,
  children,
}: {
  film: Pick<Film, "slug" | "title">;
  week: Week;
  now: number;
  /** The times. */
  children: ReactNode;
}) {
  const now = useNow(server);
  const times = useRef<HTMLDivElement>(null);
  const [away, setAway] = useState(false);
  // The question about cookies is in the same place.
  const answered = Boolean(useAnswer());
  useEffect(() => {
    const look = new IntersectionObserver(([entry]) => setAway(!entry.isIntersecting), {
      rootMargin: "-90px 0px -90px 0px",
    });
    look.observe(times.current!);
    return () => look.disconnect();
  }, []);
  const next = useWeek(all)
    .flatMap(({ shows }) => shows)
    .find(
      (show) => show.film === film.slug && show.room !== "full" && !isOver(show, now),
    );
  return (
    <>
      <div ref={times}>{children}</div>
      {next && away && answered && (
        <div className="pop border-strong bg-raised fixed inset-x-3 bottom-[calc(4.6rem+env(safe-area-inset-bottom))] z-30 mx-auto flex max-w-lg items-center justify-between gap-4 rounded-2xl border py-2 pr-2 pl-4 shadow-2xl md:bottom-5 lg:hidden">
          <p className="min-w-0 leading-snug">
            <span className="block truncate font-semibold">{film.title}</span>
            <span className="text-soft block truncate text-[14.5px]">
              Next: {dayName(next.day, dayAt(now))}, {clock(next.time)}
            </span>
          </p>
          <BookButton film={film.slug} className="cta min-h-11 shrink-0 px-5 py-2">
            Book
          </BookButton>
        </div>
      )}
    </>
  );
}
