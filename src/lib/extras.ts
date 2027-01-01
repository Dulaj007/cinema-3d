import type { Line } from "./seats";
import { rupees } from "./site";
import { monthDay, weekdayNumber } from "./time";

/** Food and drinks for one order. */
export const MOST_FOOD = 20;

/** Something to eat or to drink. */
export interface Food {
  id: string;
  name: string;
  text: string;
  kind: string;
  price: number;
  picture: string;
  /** Empty: every cinema has it. */
  cinemas: string[];
  /** People are asked about it when they book. Otherwise it is only on the page of the menu. */
  asked: boolean;
}

export interface Offer {
  id: string;
  title: string;
  text: string;
  picture: string;
  /** In capital letters. Empty: nobody has to type anything. */
  code: string;
  cut: "none" | "percent" | "amount";
  /** Per cent, or rupees. */
  value: number;
  target: "tickets" | "food" | "all";
  cinemas: string[];
  /** Days of the film. Empty: no limit. */
  first: string;
  last: string;
  /** 0 is Sunday. Empty: every day. */
  weekdays: number[];
  /** So many people at least. */
  least: number;
}

/** What somebody wants to eat: how many of each, by the id of the food. */
export type Basket = Record<string, number>;

/** What an offer has to know about a booking. */
export interface Visit {
  cinema: string;
  /** Day of the film. */
  day: string;
  people: number;
}

const has = (cinemas: string[], cinema: string) =>
  !cinemas.length || cinemas.includes(cinema);

/** What a cinema sells. */
export const menuOf = <T extends { cinemas: string[] }>(all: T[], cinema: string) =>
  all.filter((one) => has(one.cinemas, cinema));

/** Food with the same heading stands together, in the order of the list. */
export function kindsOf(menu: Food[]): { kind: string; foods: Food[] }[] {
  const kinds = new Map<string, Food[]>();
  for (const food of menu) kinds.set(food.kind, [...(kinds.get(food.kind) ?? []), food]);
  return [...kinds].map(([kind, foods]) => ({ kind, foods }));
}

export const pieces = (basket: Basket) =>
  Object.values(basket).reduce((sum, n) => sum + n, 0);

/** Food that exists, as lines of a bill. */
export const foodLines = (basket: Basket, menu: Food[]): Line[] =>
  menu.flatMap(({ id, name, price }) =>
    basket[id] > 0
      ? [
          {
            label: name,
            count: basket[id],
            amount: basket[id] * price,
            kind: "food" as const,
          },
        ]
      : [],
  );

const DAYS = [
  "Sundays",
  "Mondays",
  "Tuesdays",
  "Wednesdays",
  "Thursdays",
  "Fridays",
  "Saturdays",
];
/** "Tuesdays", "Mondays and Tuesdays". Weeks start on Monday here. */
function daysOf(weekdays: number[]) {
  const names = [...weekdays].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
  const words = names.map((day) => DAYS[day]);
  return words.length < 2
    ? words.join("")
    : `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`;
}

/** When and for whom it is, in a few words: "Tuesdays. For 4 people or more." */
export function rulesOf({ weekdays, first, last, least }: Offer, today = ""): string[] {
  return [
    weekdays.length > 0 && weekdays.length < 7 && daysOf(weekdays),
    first > today && last
      ? `${monthDay(first)} to ${monthDay(last)}`
      : last
        ? `Until ${monthDay(last)}`
        : first > today && `From ${monthDay(first)}`,
    least > 1 && `${least} people or more`,
  ].filter((rule) => typeof rule === "string");
}

/** Why an offer does not count for a visit. Empty: it does. */
export function against(offer: Offer, { cinema, day, people }: Visit): string {
  if (!has(offer.cinemas, cinema)) return "This offer is for another cinema.";
  if (offer.first && day < offer.first)
    return `This offer starts on ${monthDay(offer.first)}.`;
  if (offer.last && day > offer.last) return "This offer is over on the day of the film.";
  if (offer.weekdays.length && !offer.weekdays.includes(weekdayNumber(day)))
    return `This offer is for ${daysOf(offer.weekdays)}.`;
  if (people < offer.least) return `This offer is for ${offer.least} people or more.`;
  return "";
}

/** Rupees that an offer takes off some lines. Never more than they cost. */
export function cutOf(offer: Offer, lines: Line[]): number {
  const sum = lines
    .filter(
      ({ kind }) =>
        offer.target === "all" || (offer.target === "food") === (kind === "food"),
    )
    .reduce((all, { amount }) => all + amount, 0);
  if (offer.cut === "percent")
    return Math.round((sum * Math.min(offer.value, 100)) / 100);
  return offer.cut === "amount" ? Math.min(offer.value, sum) : 0;
}

export interface Priced {
  lines: Line[];
  total: number;
  offer?: Offer;
}

/**
 * The whole bill. Offers are never added up: the one that saves most counts, and that can be the
 * one somebody typed a code for.
 */
export function priced(
  tickets: Line[],
  food: Line[],
  offers: Offer[],
  visit: Visit,
): Priced {
  const lines = [...tickets, ...food];
  const sum = lines.reduce((all, { amount }) => all + amount, 0);
  let winner: Offer | undefined;
  let most = 0;
  for (const offer of offers) {
    const cut = against(offer, visit) ? 0 : cutOf(offer, lines);
    if (cut > most) [winner, most] = [offer, cut];
  }
  return winner
    ? {
        lines: [
          ...lines,
          { label: winner.title, count: 1, amount: -most, kind: "offer" },
        ],
        total: sum - most,
        offer: winner,
      }
    : { lines, total: sum };
}

/** "20% off tickets", "Rs. 500 off snacks". Empty when an offer is only words. */
export const cutName = ({ cut, value, target }: Offer) =>
  cut === "none"
    ? ""
    : `${cut === "percent" ? `${value}%` : rupees(value)} off${{ all: "", tickets: " tickets", food: " snacks" }[target]}`;

/** What is ordered to eat, without prices: "2 Salted popcorn, 1 Cola". */
export const foodNames = (lines: Line[]) =>
  lines
    .filter(({ kind }) => kind === "food")
    .map(({ count, label }) => `${count} ${label}`)
    .join(", ");

/** Codes are typed from a poster, so case and spaces do not matter. */
export const codeOf = (text: string) =>
  text
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 20);
