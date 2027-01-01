"use client";

import { Expand, Lightbulb, LightbulbOff, X } from "lucide-react";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { picture, type Film } from "@/lib/film";
import type { Layout, Seat } from "@/hall/layout";
import type { Hall } from "@/hall/renderer";

const none: ReadonlySet<string> = new Set();

interface Props {
  film: Film;
  layout: Layout;
  seat: Seat;
  taken?: ReadonlySet<string>;
  yours?: ReadonlySet<string>;
  className?: string;
  children?: ReactNode;
}

/**
 * What somebody sees from a seat, without 3D: a dark hall, and the picture as large as it is in
 * that place.
 */
function Flat({ film, layout, seat }: Pick<Props, "film" | "layout" | "seat">) {
  const { width, height, curve } = layout.screen;
  const share = width / (seat.z - 0.3 + curve) / (2 * Math.tan((42 * Math.PI) / 180));
  return (
    <div className="absolute inset-0 grid place-items-center bg-[radial-gradient(#241c29,var(--color-night)_75%)]">
      <div
        className="relative mb-[4%] overflow-hidden rounded-[2px] shadow-[0_0_5rem_-1rem_var(--accent)]"
        style={{ width: `${Math.min(96, share * 100)}%`, aspectRatio: width / height }}
      >
        <Image
          src={picture(film, "screen")}
          alt=""
          fill
          sizes="100vw"
          quality={60}
          className="object-cover"
        />
      </div>
    </div>
  );
}

/**
 * The hall, seen from a seat. A photograph of the 3D scene is there at once; the scene itself
 * loads when the page has nothing more important to do, and takes over without a jump.
 */
export function HallView({
  film,
  layout,
  seat,
  taken = none,
  yours = none,
  className = "",
  children,
}: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const hall = useRef<Hall | null>(null);
  const latest = useRef({ film, seat, taken, yours });
  const [state, setState] = useState<"photo" | "live" | "flat">("photo");
  const [lights, setLights] = useState(false);
  const [big, setBig] = useState(false);
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    latest.current = { film, seat, taken, yours };
  });

  useEffect(() => {
    let gone = false;
    const start = async () => {
      const { createHall } = await import("@/hall/renderer");
      if (gone || !canvas.current) return;
      const first = latest.current.film;
      const made = await createHall(canvas.current, {
        layout,
        film: picture(first, "screen"),
        reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
        onReady: () => setState("live"),
        onLost: () => setState("flat"),
      });
      if (gone) return made?.destroy();
      if (!made) return setState("flat");
      // The visitor may have changed something in the meantime.
      const { film, seat, taken, yours } = latest.current;
      if (film !== first) made.film(picture(film, "screen"));
      made.seats(taken, yours);
      made.sit(seat, "now");
      hall.current = made;
    };
    // Safari has no requestIdleCallback.
    const idle = window.requestIdleCallback
      ? window.requestIdleCallback(start, { timeout: 1500 })
      : window.setTimeout(start, 300);
    return () => {
      gone = true;
      if (window.cancelIdleCallback) window.cancelIdleCallback(idle);
      else clearTimeout(idle);
      hall.current?.destroy();
      hall.current = null;
    };
  }, [layout]);

  useEffect(() => hall.current?.sit(seat), [seat]);
  useEffect(() => hall.current?.seats(taken, yours), [taken, yours]);
  useEffect(() => hall.current?.film(picture(film, "screen")), [film]);
  useEffect(() => hall.current?.lights(lights), [lights]);

  const close = useCallback(() => setBig(false), []);
  useEffect(() => {
    if (!big) return;
    const key = (event: KeyboardEvent) => event.key === "Escape" && close();
    addEventListener("keydown", key);
    document.documentElement.style.overflow = "hidden";
    return () => {
      removeEventListener("keydown", key);
      document.documentElement.style.overflow = "";
    };
  }, [big, close]);

  const hand = useRef<{ x: number; y: number } | null>(null);
  const turn = (x: number, y: number) => {
    hall.current?.turn(x, y);
    setTouched(true);
  };

  return (
    <div
      data-hall={state}
      // The box around it rises above the bars of the page: has-data-big.
      data-big={big || undefined}
      className={`bg-night isolate overflow-hidden ${big ? "fixed inset-0 z-[60]" : `relative ${className}`}`}
    >
      <div
        className={`absolute inset-0 transition-opacity duration-500 ${state === "live" ? "opacity-0" : ""}`}
      >
        {layout.plan.model === "measured" && film.seat ? (
          // Drawn in this very hall, see tools/stills.mjs.
          <Image
            src={picture(film, "seat")}
            alt=""
            fill
            sizes="(max-width: 1023px) 100vw, 60vw"
            quality={60}
            loading="eager"
            className="object-cover"
          />
        ) : (
          <Flat film={film} layout={layout} seat={seat} />
        )}
      </div>
      <div
        role="img"
        aria-label={`View of the screen from seat ${seat.id}. Drag or use the arrow keys to look around.`}
        tabIndex={state === "live" ? 0 : -1}
        className={`absolute inset-0 -outline-offset-4 ${state === "live" ? "cursor-grab active:cursor-grabbing" : "hidden"} ${big ? "touch-none" : "touch-pan-y"}`}
        onPointerDown={(event) => {
          hand.current = { x: event.clientX, y: event.clientY };
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={(event) => {
          if (!hand.current) return;
          const speed = 1.5 / event.currentTarget.clientWidth;
          // On a phone the page scrolls when the finger goes up or down.
          turn(
            (hand.current.x - event.clientX) * speed,
            big || event.pointerType === "mouse"
              ? (event.clientY - hand.current.y) * speed
              : 0,
          );
          hand.current = { x: event.clientX, y: event.clientY };
        }}
        onPointerUp={() => (hand.current = null)}
        onPointerCancel={() => (hand.current = null)}
        onDoubleClick={() => hall.current?.sit(seat)}
        onKeyDown={(event) => {
          const step = {
            ArrowLeft: [-0.14, 0],
            ArrowRight: [0.14, 0],
            ArrowUp: [0, 0.1],
            ArrowDown: [0, -0.1],
          }[event.key];
          if (!step) return;
          event.preventDefault();
          turn(step[0], step[1]);
        }}
      />
      <canvas
        ref={canvas}
        aria-hidden
        className={`pointer-events-none absolute inset-0 -z-0 size-full transition-opacity duration-500 ${state === "live" ? "" : "opacity-0"}`}
      />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#0c0a0fd0] to-transparent" />
      {state === "live" && !touched && (
        <p className="hint text-soft pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 rounded-full bg-[#0c0a0fb3] px-3 py-1.5 text-xs whitespace-nowrap">
          Drag to look around
        </p>
      )}
      <div
        className={`pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-3 md:p-4 ${big ? "pb-[max(1rem,env(safe-area-inset-bottom))]" : ""}`}
      >
        <div className="min-w-0">{children}</div>
        {state === "live" && (
          <div className="pointer-events-auto flex shrink-0 gap-1.5">
            <button
              type="button"
              onClick={() => setLights(!lights)}
              aria-pressed={lights}
              aria-label="Lights in the hall"
              className="text-soft hover:text-text aria-pressed:bg-text aria-pressed:text-night grid size-11 place-content-center rounded-full bg-[#0c0a0fb3]"
            >
              {lights ? (
                <Lightbulb className="size-5" />
              ) : (
                <LightbulbOff className="size-5" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setBig(!big)}
              aria-label={big ? "Close the large view" : "Large view"}
              className="text-soft hover:text-text grid size-11 place-content-center rounded-full bg-[#0c0a0fb3]"
            >
              {big ? <X className="size-5" /> : <Expand className="size-[18px]" />}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
