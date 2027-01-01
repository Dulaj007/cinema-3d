import {
  boolean,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
} from "drizzle-orm/pg-core";
import type { Plan } from "../hall/layout";

/** A moment, as milliseconds since 1970 like everywhere else in the code. */
const moment = (name?: string) =>
  name
    ? timestamp(name, { withTimezone: true, mode: "date" })
    : timestamp({ withTimezone: true, mode: "date" });

/** What the owner can change about the site itself. One row per group, see lib/site.ts. */
export const settings = pgTable("settings", {
  key: text().primaryKey(),
  value: jsonb().notNull(),
});

export const cinemas = pgTable("cinemas", {
  /** Part of addresses: "misty-lite". */
  id: text().primaryKey(),
  name: text().notNull(),
  short: text().notNull(),
  town: text().notNull(),
  address: text().notNull(),
  region: text().notNull().default(""),
  phone: text().notNull().default(""),
  email: text().notNull().default(""),
  whatsapp: text().notNull().default(""),
  directions: text().notNull().default(""),
  lat: doublePrecision(),
  lng: doublePrecision(),
  about: text().notNull().default(""),
  equipment: text().array().notNull().default([]),
  sort: integer().notNull().default(0),
  active: boolean().notNull().default(true),
});

/** Ticket prices in rupees. A couple box is always sold as a whole. */
export interface Prices {
  adult: number;
  child: number;
  box: number;
}

export const halls = pgTable("halls", {
  /** "misty-lite-1" */
  id: text().primaryKey(),
  cinema: text()
    .notNull()
    .references(() => cinemas.id),
  name: text().notNull(),
  plan: jsonb().$type<Plan>().notNull(),
  prices: jsonb().$type<Prices>().notNull(),
  /** Minutes between two films. */
  cleaning: integer().notNull().default(20),
  sort: integer().notNull().default(0),
  active: boolean().notNull().default(true),
  /** Gets sample times until the real ones come. */
  sample: boolean().notNull().default(false),
});

export const films = pgTable("films", {
  /** Part of addresses: "spider-man-brand-new-day". */
  slug: text().primaryKey(),
  title: text().notNull(),
  /** First day in the cinema, "2026-12-26". */
  release: text().notNull(),
  /** Minutes. Missing while the distributor has not said. */
  runtime: integer(),
  rating: text().notNull().default(""),
  languages: text().array().notNull().default([]),
  genres: text().array().notNull().default([]),
  director: text().notNull().default(""),
  cast: text("actors").array().notNull().default([]),
  line: text().notNull().default(""),
  story: text().notNull().default(""),
  accent: text().notNull().default("#ff8f45"),
  /** Part of the wide still that has to stay visible on narrow screens. */
  focus: text().notNull().default("50% 50%"),
  /** Pictures, as addresses on this site. */
  poster: text().notNull().default(""),
  wide: text().notNull().default(""),
  screen: text().notNull().default(""),
  seat: text().notNull().default(""),
  og: text().notNull().default(""),
  /** The eleven letters that YouTube gives a video. */
  trailer: text().notNull().default(""),
  country: text().notNull().default(""),
  imdb: text().notNull().default(""),
  hidden: boolean().notNull().default(false),
  sample: boolean().notNull().default(false),
});

export const shows = pgTable(
  "shows",
  {
    /** "misty-lite-1-20261226-1930": a hall can only start one film at a time. */
    id: text().primaryKey(),
    hall: text()
      .notNull()
      .references(() => halls.id),
    film: text()
      .notNull()
      .references(() => films.slug, { onUpdate: "cascade" }),
    starts: moment().notNull(),
    /** End of the film, without the time to leave. */
    ends: moment().notNull(),
    language: text().notNull().default(""),
    /** "2D", "3D" */
    format: text().notNull().default("2D"),
    /** Only when they differ from the ones of the hall. */
    prices: jsonb().$type<Prices>(),
    /** No more tickets on the site: sold at the counter only, or cancelled. */
    closed: boolean().notNull().default(false),
    sample: boolean().notNull().default(false),
  },
  (table) => [index("shows_starts").on(table.starts), index("shows_film").on(table.film)],
);

export type CinemaRow = typeof cinemas.$inferSelect;
export type HallRow = typeof halls.$inferSelect;
export type FilmRow = typeof films.$inferSelect;
export type ShowRow = typeof shows.$inferSelect;
