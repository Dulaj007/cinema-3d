"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

const OLD = 30 * 60_000;

/**
 * Pages are built ahead, and the visit itself orders the next version. So after a quiet night the
 * first visitor would read the times of yesterday, and so would a phone that kept the page open.
 * This asks for the new version and swaps it in. Scroll position and choices stay.
 */
export function Fresh({ built }: { built: number }) {
  const router = useRouter();
  useEffect(() => {
    let timers: number[] = [];
    const look = () => {
      timers.forEach(clearTimeout);
      const old = document.visibilityState === "visible" && Date.now() - built > OLD;
      // The new version needs a moment. When it is here, `built` changes and the rest is cancelled.
      timers = old
        ? [500, 2500, 9000].map((ms) => window.setTimeout(() => router.refresh(), ms))
        : [];
    };
    look();
    document.addEventListener("visibilitychange", look);
    return () => {
      timers.forEach(clearTimeout);
      document.removeEventListener("visibilitychange", look);
    };
  }, [built, router]);
  return null;
}
