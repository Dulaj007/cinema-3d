"use client";

import { useSyncExternalStore } from "react";
import type { Party } from "./seats";

/** A ticket on this phone. Nothing about it is sent anywhere. */
export interface Ticket {
  code: string;
  show: string;
  film: string;
  day: string;
  time: string;
  ends: string;
  language: string;
  seats: string[];
  party: Party;
  total: number;
  name: string;
}

const KEY = "misty-lite:tickets";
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
  return `ML-${Array.from(crypto.getRandomValues(new Uint8Array(5)), (n) => letters[n % letters.length]).join("")}`;
}
