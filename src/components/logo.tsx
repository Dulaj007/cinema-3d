"use client";

import { useCinema, useSite } from "./site";

/** Projector light that sinks into the mist: the sign of the site, drawn as one shape. */
export function Mark({ className, id = "mark" }: { className?: string; id?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={className}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0.35" y2="1">
          <stop offset="0" stopColor="#ffd98a" />
          <stop offset="0.5" stopColor="#ff8a3d" />
          <stop offset="1" stopColor="#e8336b" />
        </linearGradient>
        <mask id={`${id}-mist`}>
          <rect width="32" height="32" fill="#fff" />
          <path
            d="M-2 18h23M10 22.4h28M-2 27.2h27"
            stroke="#000"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </mask>
      </defs>
      <circle cx="16" cy="16" r="14.5" fill={`url(#${id})`} mask={`url(#${id}-mist)`} />
    </svg>
  );
}

/** Sign, name, and the town of the chosen cinema. The last word of the name is quieter. */
export function Logo({ id, large }: { id?: string; large?: boolean }) {
  const { name, logo, cinemas } = useSite();
  const { town } = useCinema();
  const words = name.split(" ");
  const last = words.length > 1 ? words.pop() : "";
  return (
    <span
      className={`inline-flex max-w-full items-center ${large ? "gap-3" : "gap-2.5"}`}
    >
      {logo ? (
        // eslint-disable-next-line @next/next/no-img-element -- small, and made to size already
        <img src={logo} alt="" className={`shrink-0 ${large ? "h-11" : "h-8"}`} />
      ) : (
        <Mark id={id} className={`shrink-0 ${large ? "size-11" : "size-8"}`} />
      )}
      <span className="font-display min-w-0 leading-none font-bold tracking-tight">
        <span
          className={large ? "text-2xl" : "block truncate pb-0.5 text-lg leading-none"}
        >
          {words.join(" ")} <span className="text-soft font-medium">{last}</span>
        </span>
        <span
          // The header of a computer has a button with the town in it.
          className={`${id === "header" && cinemas.length > 1 ? "md:hidden" : ""} text-faint block font-sans font-medium tracking-normal ${large ? "mt-1.5 text-[13px]" : "mt-0.5 truncate text-[11px]"}`}
        >
          {town}
        </span>
      </span>
    </span>
  );
}
