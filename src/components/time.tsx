"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { Show } from "@/lib/shows";
import { clock } from "@/lib/time";

/**
 * The time, for lists that hide shows that have started. Pages are built ahead, so the first
 * picture uses the time of the server and the right one follows as soon as the page is alive.
 */
export function useNow(server: number) {
  const [now, setNow] = useState(server);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const timer = setInterval(tick, 30_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

/** One show time that leads to the seats. */
export function Stub({
  show,
  film,
  when,
  main,
}: {
  show: Show;
  film: string;
  when?: string;
  /** The one that most people want. */ main?: boolean;
}) {
  const { room } = show;
  const kind = [show.language, show.format !== "2D" && show.format]
    .filter(Boolean)
    .join(" ");
  const note =
    room === "full"
      ? "Sold out"
      : room === "few"
        ? [kind, "few left"].filter(Boolean).join(", ")
        : kind || "Seats free";
  const text = (
    <>
      <span className="font-display text-[17px] font-bold tabular-nums">
        {when && <span className="font-semibold max-[359px]:block">{when} </span>}
        {clock(show.time)}
      </span>
      <span
        className={`text-[12.5px] ${main ? "" : room === "few" ? "text-glow" : "text-soft"}`}
      >
        {note}
      </span>
    </>
  );
  if (room === "full") return <span className="stub opacity-55">{text}</span>;
  return (
    <Link
      href={`/book/${show.id}`}
      prefetch={false}
      className={main ? "stub stub-main" : "stub"}
      aria-label={`${film}, ${when ?? ""} ${clock(show.time)}, ${note}. Choose seats`}
    >
      {text}
    </Link>
  );
}
