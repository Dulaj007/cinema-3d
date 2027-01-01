"use client";

import { Bookmark } from "lucide-react";
import { toggle, useMe } from "@/lib/me";

/** Keeps a film for later, on a card or as a button with words. */
export function Save({
  film,
  words,
  className = "",
}: {
  film: { slug: string; title: string };
  words?: boolean;
  className?: string;
}) {
  const on = Boolean(useMe()?.saved.includes(film.slug));
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={`Save ${film.title} for later`}
      onClick={() => toggle(film.slug)}
      className={`${
        words
          ? "ghost"
          : "grid size-11 place-content-center rounded-full bg-[#0c0a0f99] backdrop-blur-sm hover:bg-[#0c0a0fe0]"
      } ${className}`}
    >
      <Bookmark
        key={String(on)}
        className={`size-5 ${on ? "text-ember pop fill-current" : ""}`}
        strokeWidth={1.9}
        aria-hidden
      />
      {words && (on ? "Saved" : "Save for later")}
    </button>
  );
}
