"use client";

import { Check, ChevronDown, MapPin } from "lucide-react";
import { useState } from "react";
import { Sheet } from "./sheet";
import { chooseCinema, useCinema, useSite } from "./site";

/** Every cinema with its town. Tapping one changes times, halls and contact everywhere. */
export function CinemaList({ onChoose }: { onChoose?: () => void }) {
  const { cinemas } = useSite();
  const { id } = useCinema();
  return (
    <ul className="grid gap-2">
      {cinemas.map((cinema) => (
        <li key={cinema.id}>
          <button
            type="button"
            aria-pressed={cinema.id === id}
            onClick={() => {
              chooseCinema(cinema.id);
              onChoose?.();
            }}
            className="bg-raised flex w-full items-center justify-between gap-4 rounded-2xl px-4.5 py-3.5 text-left transition-[filter] hover:brightness-125"
          >
            <span className="min-w-0">
              <span className="font-display block text-lg font-semibold">
                {cinema.name}
              </span>
              <span className="text-soft block text-[14.5px]">
                {cinema.sample ? "Example, does not exist" : cinema.address.join(", ")}
              </span>
            </span>
            {cinema.id === id && (
              <Check className="text-ember size-6 shrink-0" aria-hidden />
            )}
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Says which cinema this is about, and lets somebody choose another one. */
export function CinemaSwitch({ className = "" }: { className?: string }) {
  const { cinemas } = useSite();
  const { town } = useCinema();
  const [open, setOpen] = useState(false);
  if (cinemas.length < 2) return null;
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`Cinema: ${town}. Choose another one`}
        className={`text-soft hover:text-text flex min-h-11 items-center gap-1.5 rounded-full px-3 text-[15px] transition-colors ${className}`}
      >
        <MapPin className="size-5 md:size-4" strokeWidth={1.8} aria-hidden />
        <span className="hidden max-w-32 truncate md:block">{town}</span>
        <ChevronDown className="hidden size-4 md:block" aria-hidden />
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Your cinema">
        <CinemaList onChoose={() => setOpen(false)} />
      </Sheet>
    </>
  );
}

/** One line with the chosen cinema, for a window that is open already. */
export function CinemaName({ onChange }: { onChange: () => void }) {
  const { name } = useCinema();
  return (
    <button
      type="button"
      onClick={onChange}
      className="text-soft hover:text-text -mt-2 mb-2 flex min-h-11 items-center gap-1.5 text-[15px]"
    >
      <MapPin className="size-4" strokeWidth={1.8} aria-hidden />
      {name}
      <ChevronDown className="size-4" aria-hidden />
      <span className="sr-only">Choose another cinema</span>
    </button>
  );
}
