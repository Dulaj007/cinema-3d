"use client";

import { ArrowRight, Pause, Play } from "lucide-react";
import Image, { getImageProps } from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { isComing, opening, picture, type Film } from "@/lib/film";
import { isOver, type Show, type Week } from "@/lib/shows";
import { dayAt, dayName, length } from "@/lib/time";
import { useWeek } from "./site";
import { Stub, useNow } from "./time";
import { Trailer } from "./trailer";

interface Slide {
  film: Film;
  /** Next shows, soonest first. Empty for a film that is not out yet. */
  shows: Show[];
}

const SECONDS = 8;

/** The films of the week, newest first, or the ones that open next. */
function slidesOf(week: Week, films: Film[], now: number): Slide[] {
  const shows = week.flatMap((entry) => entry.shows).filter((show) => !isOver(show, now));
  const today = week[0].day;
  const playing = films
    .filter((film) => shows.some((show) => show.film === film.slug))
    .sort((a, b) => Number(isComing(a, today)) - Number(isComing(b, today)));
  const shown = playing.length
    ? playing
    : films.filter((film) => film.release > today).reverse();
  return shown.slice(0, 4).map((film) => ({
    film,
    shows: shows.filter((show) => show.film === film.slug).slice(0, 6),
  }));
}

/** The still on wide screens, the poster on phones. The browser only loads one of them. */
function Backdrop({ film, first }: { film: Film; first: boolean }) {
  const common = {
    alt: "",
    sizes: "100vw",
    quality: 60,
    loading: first ? "eager" : "lazy",
    fetchPriority: first ? "high" : "auto",
  } as const;
  const wide = getImageProps({
    ...common,
    src: picture(film, "wide"),
    width: 1920,
    height: 1080,
  }).props;
  const tall = getImageProps({
    ...common,
    src: picture(film, "poster"),
    width: 720,
    height: 1080,
  }).props;
  return (
    <picture>
      <source media="(max-width: 767px)" srcSet={tall.srcSet} sizes="100vw" />
      <img
        {...wide}
        alt=""
        className="hero-image absolute inset-0 size-full object-cover object-top md:object-(--focus)"
        style={{ "--focus": film.focus } as React.CSSProperties}
      />
    </picture>
  );
}

export function Hero({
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
  const slides = useMemo(() => slidesOf(week, films, server), [week, films, server]);
  const [at, setIndex] = useState(0);
  const index = Math.min(at, Math.max(0, slides.length - 1));
  const [seen, setSeen] = useState(1);
  const [paused, setPaused] = useState(false);
  const [resting, setResting] = useState(false);
  const touch = useRef(0);
  const today = dayAt(now);

  const go = (to: number) => {
    const target = (to + slides.length) % slides.length;
    setIndex(target);
    setSeen((count) => Math.max(count, target + 1));
  };

  useEffect(() => {
    // Nothing runs by itself for people who asked for less movement.
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    const rest = () => setResting(document.hidden || still.matches);
    rest();
    document.addEventListener("visibilitychange", rest);
    return () => document.removeEventListener("visibilitychange", rest);
  }, []);

  if (!slides.length) return <h1 className="sr-only">Films and times</h1>;
  const { film, shows } = slides[index];
  const next = slides[(index + 1) % slides.length].film;
  const open = shows.filter((show) => !isOver(show, now)).slice(0, 3);
  const stop = paused || resting;
  return (
    <section
      aria-roledescription="carousel"
      aria-label="Films right now"
      className="relative -mt-[4.25rem] h-[min(calc(100svh-6.5rem),50rem)] min-h-[36rem] overflow-hidden md:h-[min(100svh,56rem)]"
      style={{ "--accent": film.accent } as React.CSSProperties}
      onPointerDown={(event) =>
        (touch.current = event.pointerType === "touch" ? event.clientX : 0)
      }
      onPointerUp={(event) => {
        const moved = touch.current ? event.clientX - touch.current : 0;
        if (Math.abs(moved) > 60) go(index - Math.sign(moved));
      }}
    >
      {slides.slice(0, seen).map((slide, i) => (
        <div
          key={slide.film.slug}
          aria-hidden
          className={`absolute inset-0 transition-opacity duration-1000 ${i === index ? "opacity-100" : "opacity-0"}`}
        >
          <Backdrop film={slide.film} first={i === 0} />
        </div>
      ))}
      <div className="mist bottom-0 h-1/2 opacity-35" />
      <div className="absolute inset-0 bg-[linear-gradient(180deg,#0c0a0fb0,#0c0a0f00_22%,#0c0a0f00_34%,#0c0a0fd9_66%,#0c0a0f)] md:bg-[linear-gradient(180deg,#0c0a0f99,#0c0a0f00_26%,#0c0a0f00_50%,#0c0a0f),linear-gradient(90deg,#0c0a0fd1,#0c0a0f66_38%,#0c0a0f00_66%)]" />

      <div className="wrap relative flex h-full items-end pb-[4.5rem] md:pb-28">
        <div
          key={film.slug}
          className="flex items-end gap-12"
          role="group"
          aria-roledescription="slide"
          aria-label={`${index + 1} of ${slides.length}`}
        >
          <Image
            src={picture(film, "poster")}
            alt=""
            width={260}
            height={390}
            sizes="(max-width: 767px) 1px, 260px"
            className="hero-poster hidden w-52 shrink-0 -rotate-2 rounded-2xl shadow-[0_30px_90px_-20px_var(--accent)] md:block lg:w-64"
          />
          <div className="hero-text flex min-w-0 flex-col items-start gap-4 md:gap-5">
            <h1
              className="text-[clamp(2.9rem,1.8rem+4.9vw,6.2rem)] leading-[0.92] font-extrabold tracking-[-0.045em]"
              style={{ "--i": 1 } as React.CSSProperties}
            >
              {film.title}
            </h1>
            <p
              className="text-text/85 text-[1.05rem] md:text-xl"
              style={{ "--i": 2 } as React.CSSProperties}
            >
              {film.line}
              <span className="text-soft mt-1 block text-[15px] md:text-base">
                {[
                  film.languages.join(" and "),
                  film.genres[0],
                  film.runtime && length(film.runtime),
                ]
                  .filter(Boolean)
                  .join(", ")}
              </span>
            </p>
            {open.length ? (
              <div
                className="flex max-w-full flex-col gap-2.5"
                style={{ "--i": 3 } as React.CSSProperties}
              >
                <div className="-mx-1 flex flex-wrap gap-2 px-1 max-md:[&>*:nth-child(3)]:hidden">
                  {open.map((show, i) => (
                    <Stub
                      key={show.id}
                      show={show}
                      film={film.title}
                      when={dayName(show.day, today)}
                      main={i === 0}
                    />
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-x-6">
                  {film.trailer && (
                    <Trailer
                      film={film}
                      className="text-text/90 hover:text-text inline-flex items-center gap-2 py-1.5 font-medium"
                    >
                      <Play className="size-4 fill-current" aria-hidden /> Trailer
                    </Trailer>
                  )}
                  <Link
                    href={`/movies/${film.slug}`}
                    className="text-text/90 hover:text-text inline-flex items-center gap-1.5 py-1.5 font-medium"
                  >
                    About the film <ArrowRight className="size-4" aria-hidden />
                  </Link>
                </div>
              </div>
            ) : (
              <Link
                href={`/movies/${film.slug}`}
                className="cta"
                style={{ "--i": 3 } as React.CSSProperties}
              >
                {film.release ? `Opens ${opening(film)}` : "Coming soon"}
              </Link>
            )}
          </div>
        </div>
      </div>

      <div className="wrap absolute inset-x-0 bottom-5 flex items-center justify-between md:bottom-9">
        <div className="flex items-center gap-1">
          {slides.map((slide, i) => (
            <button
              key={slide.film.slug}
              type="button"
              onClick={() => go(i)}
              aria-label={`Show ${slide.film.title}`}
              aria-current={i === index}
              className={`grid h-10 items-center px-0.5 transition-[width] duration-500 ${i === index ? "w-16" : "w-8"}`}
            >
              <span className="h-[3px] overflow-hidden rounded-full bg-white/25">
                {i === index && (
                  <span
                    key={`${index}-${resting}`}
                    className="block h-full origin-left rounded-full bg-white"
                    style={{
                      animation: resting ? undefined : `fill ${SECONDS}s linear`,
                      animationPlayState: stop ? "paused" : "running",
                    }}
                    onAnimationEnd={() => go(index + 1)}
                  />
                )}
              </span>
            </button>
          ))}
          <button
            type="button"
            onClick={() => setPaused(!paused)}
            aria-label={paused ? "Play" : "Pause"}
            className="ml-1 grid size-10 place-content-center rounded-full text-white/80 hover:text-white"
          >
            {paused ? (
              <Play className="size-4" fill="currentColor" />
            ) : (
              <Pause className="size-4" fill="currentColor" />
            )}
          </button>
        </div>
        <button
          type="button"
          onClick={() => go(index + 1)}
          className="hidden items-center gap-3 rounded-2xl bg-[#120f16cc] p-2 pr-4 text-left transition-colors hover:bg-[#1d1823] md:flex"
        >
          <Image
            src={picture(next, "poster")}
            alt=""
            width={40}
            height={60}
            sizes="40px"
            quality={60}
            className="rounded-lg"
          />
          <span className="text-soft text-sm">
            Next
            <span className="text-text block text-[15px] font-semibold">
              {next.title}
            </span>
          </span>
        </button>
      </div>
    </section>
  );
}
