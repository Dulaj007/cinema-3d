"use client";

import { CalendarPlus } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { picture, type Film } from "@/lib/film";
import { saveCalendar } from "@/lib/ics";
import { isOver, type Week } from "@/lib/shows";
import { clock, dayAt, dayName, length, moment, monthDay, weekday } from "@/lib/time";
import { Days, firstOpen } from "./now-showing";
import { useCinema, useWeek } from "./site";
import { Stub, useNow } from "./time";

/** A whole day in the cinema, from the first film to the last. */
export function Timetable({
  week: all,
  films,
  now: server,
}: {
  week: Week;
  films: Film[];
  now: number;
}) {
  const now = useNow(server);
  const week = useWeek(all);
  const { halls } = useCinema();
  const today = dayAt(now);
  const [picked, setPicked] = useState<string>();
  const [language, setLanguage] = useState("All");
  const days = week.filter(({ day }) => day >= today);
  const day =
    picked && picked >= today ? picked : firstOpen(days.length ? days : week, now);
  const shows = week.find((entry) => entry.day === day)?.shows ?? [];
  const languages = [
    "All",
    ...new Set(week.flatMap((entry) => entry.shows.map((show) => show.language))),
  ];
  const wanted = shows.filter((show) => language === "All" || show.language === language);
  const listed = wanted.filter((show) => !isOver(show, now));
  const started = wanted.filter((show) => isOver(show, now));

  return (
    <>
      <Days
        days={days.map((entry) => entry.day)}
        value={day}
        today={today}
        onChange={setPicked}
      />
      <div role="group" aria-label="Language" className="rail mt-2 gap-1">
        {languages.map((name) => (
          <button
            key={name}
            type="button"
            aria-pressed={name === language}
            onClick={() => setLanguage(name)}
            className="text-faint hover:text-text aria-pressed:text-ember min-h-11 rounded-full px-3.5 text-[15px] aria-pressed:font-semibold"
          >
            {name}
          </button>
        ))}
      </div>
      <h2 className="mt-8 text-3xl">
        {weekday(day)}, {monthDay(day)}
      </h2>
      <ol className="mt-5 grid gap-3">
        {listed.map((show) => {
          const film = films.find((f) => f.slug === show.film);
          if (!film) return null;
          const { room } = show;
          const closed = room === "full";
          const inside = (
            <>
              <Image
                src={picture(film, "poster")}
                alt=""
                width={720}
                height={1080}
                sizes="96px"
                quality={60}
                className={`h-28 w-[4.7rem] shrink-0 rounded-xl object-cover md:h-32 md:w-[5.35rem] ${closed ? "grayscale" : ""}`}
              />
              <span className="grid min-w-0 flex-1 gap-x-10 md:grid-cols-[11rem_1fr] md:items-center">
                <span className="font-display text-[1.75rem] leading-none font-extrabold tracking-tight tabular-nums md:text-4xl">
                  {clock(show.time)}
                </span>
                <span className="mt-2 min-w-0 md:mt-0">
                  <span className="font-display block truncate text-lg font-semibold md:text-2xl">
                    {film.title}
                  </span>
                  <span className="text-soft block text-[14.5px] md:text-base">
                    {[
                      halls.length > 1 && show.hall,
                      show.language,
                      show.format !== "2D" && show.format,
                      film.runtime && length(film.runtime),
                      `ends ${clock(show.ends)}`,
                    ]
                      .filter(Boolean)
                      .join(", ")}
                  </span>
                  <span
                    className={`mt-0.5 block text-[14.5px] ${room === "few" ? "text-glow" : "text-faint"}`}
                  >
                    {room === "full"
                      ? "Sold out"
                      : room === "few"
                        ? "Few seats left"
                        : "Seats free"}
                  </span>
                </span>
              </span>
              {!closed && <span className="cta hidden md:inline-flex">Choose seats</span>}
            </>
          );
          const box =
            "relative flex items-center gap-4 overflow-hidden rounded-2xl p-2.5 pr-4 md:gap-7 md:p-3 md:pr-6";
          const tint = {
            "--accent": film.accent,
            background: `color-mix(in oklab, ${film.accent} ${closed ? 3 : 13}%, var(--color-panel))`,
          } as React.CSSProperties;
          return (
            <li key={show.id}>
              {closed ? (
                <div className={`${box} opacity-55`} style={tint}>
                  {inside}
                </div>
              ) : (
                <Link
                  href={`/book/${show.id}`}
                  prefetch={false}
                  className={`${box} transition-[filter] hover:brightness-115`}
                  style={tint}
                >
                  {inside}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
      {!listed.length && (
        <p className="text-soft mt-6">
          {started.length
            ? "All shows of this day have started."
            : language === "All"
              ? "No films on this day yet."
              : `No film in ${language} on this day.`}{" "}
          Try another day.
        </p>
      )}
      {started.length > 0 && (
        <p className="text-faint mt-6 text-[15px]">
          Already started:{" "}
          {started
            .map(
              (show) =>
                `${films.find((film) => film.slug === show.film)?.title} at ${clock(show.time)}`,
            )
            .join(", ")}
        </p>
      )}
    </>
  );
}

/** All times of one film: day by day, or on a phone one day after the other. */
export function FilmTimes({
  film,
  week: all,
  now: server,
  short,
}: {
  film: Film;
  week: Week;
  now: number;
  short?: boolean;
}) {
  const [picked, setPicked] = useState("");
  const now = useNow(server);
  const week = useWeek(all);
  const today = dayAt(now);
  const days = week
    .map(({ day, shows }) => ({
      day,
      shows: shows.filter((show) => show.film === film.slug && !isOver(show, now)),
    }))
    .filter(({ shows }) => shows.length);
  const chosen = days.find(({ day }) => day === picked) ?? days[0];
  if (!chosen) return <p className="text-soft">Not in this cinema this week.</p>;
  if (short)
    return (
      <>
        <Days
          days={days.map(({ day }) => day)}
          value={chosen.day}
          today={today}
          onChange={setPicked}
        />
        <div className="mt-4 flex flex-wrap gap-2">
          {chosen.shows.map((show, i) => (
            <Stub key={show.id} show={show} film={film.title} main={i === 0} />
          ))}
        </div>
      </>
    );
  return (
    <ul className="grid gap-5">
      {days.map(({ day, shows }, i) => (
        <li key={day} className="grid items-center gap-2.5 sm:grid-cols-[8.5rem_1fr]">
          <h3 className="text-soft font-sans text-base font-medium tracking-normal">
            {dayName(day, today)}
          </h3>
          <div className="flex flex-wrap gap-2">
            {shows.map((show, k) => (
              <Stub key={show.id} show={show} film={film.title} main={i + k === 0} />
            ))}
          </div>
        </li>
      ))}
    </ul>
  );
}

/** For films that are not out yet. */
export function Remember({ film }: { film: Film }) {
  const cinema = useCinema();
  return (
    <button
      type="button"
      onClick={() =>
        saveCalendar({
          id: film.slug,
          cinema,
          title: `${film.title} opens`,
          note: `First day at ${cinema.name}.`,
          start: moment(film.release, "10:00"),
          end: moment(film.release, "11:00"),
        })
      }
      className="cta"
    >
      <CalendarPlus className="size-5" aria-hidden /> Put it in my calendar
    </button>
  );
}
