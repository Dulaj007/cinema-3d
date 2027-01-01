"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { picture, type Film } from "@/lib/film";
import { isOver, type Week } from "@/lib/shows";
import { dayAt, dayName, length } from "@/lib/time";
import { Save } from "./save";
import { useWeek } from "./site";
import { Stub, useNow } from "./time";

/** Buttons for the days that can be booked. */
export function Days({
  days,
  value,
  today,
  onChange,
}: {
  days: string[];
  value: string;
  today: string;
  onChange: (day: string) => void;
}) {
  return (
    <div role="group" aria-label="Day" className="rail gap-2 py-1">
      {days.map((day) => (
        <button
          key={day}
          type="button"
          aria-pressed={day === value}
          onClick={() => onChange(day)}
          className="bg-panel text-soft hover:text-text aria-pressed:bg-text in-[.sheet]:not-aria-pressed:bg-raised aria-pressed:text-night min-h-11 rounded-full px-4.5 text-[15px] font-medium transition-colors"
        >
          {dayName(day, today)}
        </button>
      ))}
    </div>
  );
}

/** The first day with a show that has not started. */
export const firstOpen = (week: Week, now: number) =>
  week.find(({ shows }) => shows.some((show) => !isOver(show, now)))?.day ?? week[0].day;

export function NowShowing({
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
  const today = dayAt(now);
  const days = week.filter(({ day }) => day >= today);
  const [picked, setPicked] = useState<string>();
  const day =
    picked && picked >= today ? picked : firstOpen(days.length ? days : week, now);
  const shows = week.find((entry) => entry.day === day)?.shows ?? [];
  const playing = films.filter((film) => shows.some((show) => show.film === film.slug));

  return (
    <>
      <Days
        days={days.map((entry) => entry.day)}
        value={day}
        today={today}
        onChange={setPicked}
      />
      <ul className="mt-7 grid gap-x-7 gap-y-9 md:grid-cols-3 md:gap-y-12">
        {playing.map((film) => {
          const mine = shows.filter((show) => show.film === film.slug);
          const open = mine.filter((show) => !isOver(show, now));
          const later = open.length
            ? undefined
            : week
                .flatMap((entry) => entry.shows)
                .find((show) => show.film === film.slug && !isOver(show, now));
          return (
            <li
              key={film.slug}
              className="grid grid-cols-[7.5rem_1fr] items-start gap-x-4 md:flex md:flex-col md:gap-5"
              style={{ "--accent": film.accent } as React.CSSProperties}
            >
              <div className="relative md:w-full">
                <Link
                  href={`/movies/${film.slug}`}
                  tabIndex={-1}
                  aria-hidden
                  className="group block overflow-hidden rounded-xl md:rounded-2xl"
                >
                  <Image
                    src={picture(film, "poster")}
                    alt=""
                    width={720}
                    height={1080}
                    sizes="(max-width: 767px) 120px, (max-width: 1280px) 31vw, 380px"
                    className="ease-soft aspect-2/3 w-full object-cover transition-transform duration-700 group-hover:scale-[1.035] md:aspect-4/5 md:object-top"
                  />
                </Link>
                <Save
                  film={film}
                  className="absolute top-1.5 right-1.5 md:top-3 md:right-3"
                />
              </div>
              <div className="min-w-0">
                <h3 className="text-[1.45rem] md:text-[1.75rem]">
                  <Link href={`/movies/${film.slug}`}>{film.title}</Link>
                </h3>
                <p className="text-soft mt-1.5 text-[14.5px]">
                  {film.genres.slice(0, 2).join(", ")}
                  <br />
                  {[film.runtime && length(film.runtime), film.rating]
                    .filter(Boolean)
                    .join(", ")}
                </p>
                <div className="mt-3.5 flex flex-wrap gap-2">
                  {open.map((show) => (
                    <Stub key={show.id} show={show} film={film.title} />
                  ))}
                  {later && (
                    <Stub
                      show={later}
                      film={film.title}
                      when={dayName(later.day, today)}
                    />
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      {!playing.length && (
        <p className="text-soft mt-2">No films on this day yet. Try another one.</p>
      )}
    </>
  );
}
