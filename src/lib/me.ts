"use client";

import { useEffect, useSyncExternalStore } from "react";
import { meet, save } from "@/app/(site)/profile/actions";
import type { Profile } from "@/server/people";
import { keepTickets, phoneTickets } from "./tickets";

/**
 * Who uses this phone, and which films they want to watch later. Everything works without an
 * account and stays on the phone then. With one, the server keeps it too.
 */
interface Me {
  person?: Profile["person"];
  /** Slugs of films, newest first. */
  saved: string[];
  /** The profile that `saved` has been added to. From then on the server knows best. */
  of?: string;
}

const KEY = "cinema3d:me";
const nobody: Me = { saved: [] };
let raw: string | null = null;
let cache = nobody;
const listeners = new Set<() => void>();

function read(): Me {
  try {
    const now = localStorage.getItem(KEY);
    if (now !== raw) {
      raw = now;
      const found = now ? JSON.parse(now) : nobody;
      cache = Array.isArray(found?.saved) ? found : nobody;
    }
  } catch {}
  return cache;
}

function write(me: Me) {
  cache = me;
  try {
    raw = JSON.stringify(me);
    localStorage.setItem(KEY, raw);
  } catch {}
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    removeEventListener("storage", listener);
  };
}

/** Undefined until the browser has looked. */
export const useMe = (): Me | undefined =>
  useSyncExternalStore<Me | undefined>(subscribe, read, () => undefined);

export const signedIn = () => /(?:^|; )cinema3d-in=1/.test(document.cookie);

/** Saves a film for later, or takes it away again. */
export function toggle(film: string) {
  const me = read();
  const on = !me.saved.includes(film);
  write({
    ...me,
    saved: on ? [film, ...me.saved] : me.saved.filter((slug) => slug !== film),
  });
  // Without a connection the phone tells the server the next time.
  if (signedIn()) save(film, on).catch(() => on && write({ ...read(), of: undefined }));
}

let asked = false;

/** Asks the server once per visit, and only where somebody is signed in. */
export function useSync() {
  useEffect(() => {
    if (asked) return;
    const me = read();
    if (!signedIn()) {
      // Signed out, or the time was over: what is left belongs to this phone.
      if (me.person) write({ saved: me.saved });
      return;
    }
    asked = true;
    meet({
      orders: phoneTickets().flatMap(({ order }) => order ?? []),
      saved: me.of && me.of === me.person?.id ? [] : me.saved,
    })
      .then((found) => {
        if (!found) return write({ saved: read().saved });
        write({ person: found.person, saved: found.saved, of: found.person.id });
        keepTickets(found.tickets);
      })
      .catch(() => {
        asked = false;
      });
  }, []);
}

/** After signing out the phone is empty. Everything waits in the profile. */
export function leave() {
  write(nobody);
  asked = false;
}
