"use client";

import { Share, SquarePlus } from "lucide-react";
import Image from "next/image";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useSite } from "./site";

/** What Chrome hands over when a site may be put on the home screen. */
interface Offer extends Event {
  prompt: () => Promise<void>;
}
let offer: Offer | null = null;
const listeners = new Set<() => void>();
const set = (next: Offer | null) => {
  offer = next;
  listeners.forEach((listener) => listener());
};
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

/** Chrome says it once, on whatever page somebody is. */
export function useInstallOffer() {
  useEffect(() => {
    const keep = (event: Event) => {
      event.preventDefault();
      set(event as Offer);
    };
    const done = () => set(null);
    addEventListener("beforeinstallprompt", keep);
    addEventListener("appinstalled", done);
    return () => {
      removeEventListener("beforeinstallprompt", keep);
      removeEventListener("appinstalled", done);
    };
  }, []);
}

const isApple = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) &&
  !matchMedia("(display-mode: standalone)").matches;

/** Puts the cinema between the other apps of a phone. Only shown where that is possible. */
export function Install() {
  const { name } = useSite();
  const ready = useSyncExternalStore(
    subscribe,
    () => offer,
    () => null,
  );
  const apple = useSyncExternalStore(subscribe, isApple, () => false);
  const [icon, setIcon] = useState("/icons/192.png");
  useEffect(() => {
    // The owner may have a sign of their own, and the page knows it already.
    const own = document.querySelector<HTMLLinkElement>('link[rel="apple-touch-icon"]');
    // eslint-disable-next-line react-hooks/set-state-in-effect -- only the document knows it
    if (own) setIcon(own.getAttribute("href")!);
  }, []);
  if (!ready && !apple) return null;
  return (
    <section className="bg-panel mt-14 flex flex-wrap items-center gap-x-5 gap-y-4 rounded-3xl p-5 md:mt-20 md:p-6">
      <Image
        src={icon}
        alt=""
        width={64}
        height={64}
        unoptimized
        className="size-16 rounded-2xl"
      />
      <div className="min-w-0 flex-1 basis-52">
        <h2 className="text-xl">{name} on your home screen</h2>
        {ready ? (
          <p className="text-soft mt-1.5">Opens like an app and takes no space.</p>
        ) : (
          <p className="text-soft mt-1.5 leading-relaxed">
            Tap <Share className="inline size-5 align-[-4px]" aria-hidden />
            <span className="sr-only">Share</span> in Safari, then{" "}
            <SquarePlus className="inline size-5 align-[-4px]" aria-hidden /> “Add to Home
            Screen”.
          </p>
        )}
      </div>
      {ready && (
        <button
          type="button"
          onClick={async () => {
            await ready.prompt();
            // It can be used only once.
            set(null);
          }}
          className="cta"
        >
          Add it
        </button>
      )}
    </section>
  );
}
