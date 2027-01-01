"use client";

import { useSyncExternalStore } from "react";
import type { Plan } from "../hall/layout";
import type { Cinema } from "./cinema";
import type { Film } from "./film";
import type { Party } from "./seats";

/**
 * A ticket on this phone. It carries everything that is printed on it, so it can be read without
 * a connection and after the film has left the programme.
 */
export interface Ticket {
  code: string;
  show: string;
  film: Pick<Film, "slug" | "title" | "wide" | "accent" | "focus">;
  cinema: Pick<Cinema, "name" | "short" | "address" | "directions" | "lat" | "lng">;
  hall: string;
  plan: Plan;
  day: string;
  time: string;
  ends: string;
  language: string;
  seats: string[];
  party: Party;
  total: number;
  name: string;
  sample: boolean;
}

const KEY = "cinema3d:tickets";
const none: Ticket[] = [];
let raw: string | null = null;
let cache = none;
const listeners = new Set<() => void>();

function read(): Ticket[] {
  try {
    const now = localStorage.getItem(KEY);
    if (now !== raw) {
      raw = now;
      const list: unknown = now ? JSON.parse(now) : none;
      cache = Array.isArray(list)
        ? list.filter(
            (t): t is Ticket =>
              typeof t?.code === "string" &&
              typeof t.film === "object" &&
              Array.isArray(t.seats) &&
              typeof t.day === "string",
          )
        : none;
    }
  } catch {
    // Private windows may not keep anything. Then the ticket lives as long as the page.
  }
  return cache;
}

function write(list: Ticket[]) {
  cache = list;
  try {
    raw = JSON.stringify(list);
    localStorage.setItem(KEY, raw);
  } catch {}
  listeners.forEach((listener) => listener());
}

export const keepTicket = (ticket: Ticket) => write([ticket, ...read()]);
export const dropTicket = (code: string) =>
  write(read().filter((ticket) => ticket.code !== code));

function subscribe(listener: () => void) {
  listeners.add(listener);
  addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    removeEventListener("storage", listener);
  };
}

/** Tickets on this phone, newest first. Undefined until the browser has looked. */
export const useTickets = (): Ticket[] | undefined =>
  useSyncExternalStore<Ticket[] | undefined>(subscribe, read, () => undefined);

/** Easy to read out loud on the phone: no 0, O, 1 or I. */
export function newCode() {
  const letters = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return `C3-${Array.from(crypto.getRandomValues(new Uint8Array(5)), (n) => letters[n % letters.length]).join("")}`;
}
