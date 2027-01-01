"use client";

import {
  createContext,
  useContext,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { NOWHERE, type Cinema } from "@/lib/cinema";
import { inCinema, type Week } from "@/lib/shows";
import { DEFAULTS, type Site } from "@/lib/site";

/** What every part of the page needs to know about the site. */
export interface Shared {
  name: string;
  logo: string;
  /** Times and sold seats are made up, and the page says so. */
  sample: boolean;
  sales: Site["sales"];
  /** Visitors can sign in with Google. */
  google: boolean;
  /** What food is called here, and how people get it. */
  food: Site["food"];
  cinemas: Cinema[];
}

const Context = createContext<Shared>({
  name: "",
  logo: "",
  sample: false,
  sales: DEFAULTS.sales,
  google: false,
  food: DEFAULTS.food,
  cinemas: [],
});

export function SiteProvider({
  value,
  children,
}: {
  value: Shared;
  children: ReactNode;
}) {
  return <Context value={value}>{children}</Context>;
}

export const useSite = () => useContext(Context);

const KEY = "cinema3d:cinema";
const listeners = new Set<() => void>();
let chosen: string | null | undefined;

const read = () => {
  if (chosen === undefined)
    try {
      chosen = localStorage.getItem(KEY);
    } catch {
      chosen = null;
    }
  return chosen;
};
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

export function chooseCinema(id: string) {
  chosen = id;
  try {
    localStorage.setItem(KEY, id);
  } catch {}
  listeners.forEach((listener) => listener());
}

/** The cinema that somebody visits: the one they chose last, or the first one. */
export function useCinema(): Cinema {
  const { cinemas } = useSite();
  const id = useSyncExternalStore(subscribe, read, () => null);
  return cinemas.find((cinema) => cinema.id === id) ?? cinemas[0] ?? NOWHERE;
}

/** The programme of the chosen cinema. */
export function useWeek(week: Week): Week {
  const { id } = useCinema();
  return useMemo(() => inCinema(week, id), [week, id]);
}
