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
  /** "2 Salted popcorn, 1 Cola". */
  food?: string;
  /** They have it already. */
  served?: boolean;
  name: string;
  sample: boolean;
  /** Address of the order on the server. Missing on samples, which are only on this phone. */
  order?: string;
  /** Rupees that are paid at the counter. */
  due?: number;
  /** Until when the seats are kept for somebody who pays at the counter. */
  until?: number;
  /** The cinema has cancelled it. */
  gone?: boolean;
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

/** Saves a ticket, or what has changed about one that is here already. */
export const keepTicket = (ticket: Ticket) => {
  const list = read();
  const at = list.findIndex(({ code }) => code === ticket.code);
  if (at < 0) write([ticket, ...list]);
  else if (JSON.stringify(list[at]) !== JSON.stringify(ticket))
    write(list.with(at, ticket));
};
/** The same for everything that is in a profile. */
export function keepTickets(list: Ticket[]) {
  const fresh = new Map(list.map((ticket) => [ticket.code, ticket]));
  const here = read().map((ticket) => {
    const other = fresh.get(ticket.code);
    fresh.delete(ticket.code);
    return other ?? ticket;
  });
  if (list.length) write([...fresh.values(), ...here]);
}

/** All tickets on this phone, for code that is not a component. */
export const phoneTickets = () => read();

/** Takes away what the server has too, and leaves the samples. */
export const dropOrders = () => write(read().filter(({ order }) => !order));

/** Changes a ticket only if it is on this phone. */
export const updateTicket = (ticket: Ticket) => {
  if (read().some(({ code }) => code === ticket.code)) keepTicket(ticket);
};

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
