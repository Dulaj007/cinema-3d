"use client";

import { ExternalLink, Play, X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * The trailer, over the page. YouTube is asked for nothing before somebody taps the button, and
 * then through its address without cookies.
 */
export function Trailer({
  film: { title, trailer },
  className,
  children,
}: {
  film: { title: string; trailer: string };
  className?: string;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (open) dialog.current?.showModal();
  }, [open]);
  const close = () => dialog.current?.close();
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`Watch the trailer of ${title}`}
        className={className}
      >
        {children}
      </button>
      {open && (
        <dialog
          ref={dialog}
          aria-label={`Trailer of ${title}`}
          onClose={() => setOpen(false)}
          onClick={(event) => event.target === dialog.current && close()}
          className="screening text-text"
        >
          <div className="flex items-center justify-between gap-4 pb-3">
            <p className="font-display min-w-0 truncate text-xl font-bold md:text-2xl">
              {title}
            </p>
            <div className="flex shrink-0 items-center gap-1">
              {/* Some trailers may only be shown on YouTube itself. */}
              <a
                href={`https://www.youtube.com/watch?v=${trailer}`}
                target="_blank"
                rel="noopener"
                className="text-soft hover:text-text inline-flex min-h-11 items-center gap-1.5 px-3 text-[15px]"
              >
                YouTube <ExternalLink className="size-4" aria-hidden />
              </a>
              <button
                type="button"
                onClick={close}
                aria-label="Close"
                className="bg-raised grid size-11 place-content-center rounded-full"
              >
                <X className="size-5" />
              </button>
            </div>
          </div>
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${trailer}?autoplay=1&rel=0&playsinline=1`}
            title={`Trailer of ${title}`}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
            className="aspect-video w-full rounded-xl bg-black md:rounded-2xl"
          />
        </dialog>
      )}
    </>
  );
}

/** The round button in the middle of a picture. */
export const PlaySign = () => (
  <span className="grid size-[4.5rem] place-content-center rounded-full bg-[#0c0a0f8c] ring-1 ring-white/35 backdrop-blur-md transition-[scale,background] duration-300 group-hover:scale-105 group-hover:bg-[#0c0a0fc4] md:size-24">
    <Play className="ml-1 size-7 fill-current md:size-9" strokeWidth={1.5} aria-hidden />
  </span>
);
