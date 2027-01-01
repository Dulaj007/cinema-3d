"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { answer, count, useAnswer } from "@/lib/count";

let asked = false;
const listeners = new Set<() => void>();
const ask = (again: boolean) => {
  asked = again;
  listeners.forEach((listener) => listener());
};
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

/** Asks once whether a visit may be counted. Both answers are one tap and look the same. */
export function Consent() {
  const given = useAnswer();
  const again = useSyncExternalStore(
    subscribe,
    () => asked,
    () => false,
  );
  const box = useRef<HTMLElement>(null);
  const [away, setAway] = useState(false);
  useEffect(() => count("visit"), []);
  useEffect(() => {
    if (again) box.current?.focus();
  }, [again]);
  if (given === undefined || (given && !again) || (away && !again)) return null;
  const say = (word: "yes" | "no") => {
    answer(word);
    setAway(true);
    ask(false);
  };
  return (
    <section
      ref={box}
      tabIndex={-1}
      aria-label="Cookies"
      className="pop bg-raised border-strong fixed inset-x-3 bottom-[calc(4.6rem+env(safe-area-inset-bottom))] z-50 mx-auto grid max-w-4xl gap-3.5 rounded-2xl border p-4 shadow-2xl outline-none md:bottom-5 md:grid-cols-[1fr_auto] md:items-center md:gap-8 md:py-3 md:pr-3 md:pl-6"
    >
      <p className="text-soft text-[14.5px] leading-snug">
        <strong className="text-text font-semibold">Cookies.</strong> Some are needed, for
        example to keep your tickets. May we also count which films people look at? The
        numbers stay with the cinema.{" "}
        <Link
          href="/privacy"
          className="text-text decoration-faint underline underline-offset-4"
        >
          Privacy
        </Link>
      </p>
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => say("no")}
          className="ghost min-h-11 px-3 py-2 text-[15px] md:px-5"
        >
          Only needed
        </button>
        <button
          type="button"
          onClick={() => say("yes")}
          className="ghost min-h-11 px-3 py-2 text-[15px] md:px-5"
        >
          Accept all
        </button>
      </div>
    </section>
  );
}

/** In the footer, for people who want to change their answer. */
export const ConsentAgain = () => (
  <button
    type="button"
    onClick={() => ask(true)}
    className="text-soft hover:text-text py-2 transition-colors"
  >
    Cookies
  </button>
);
