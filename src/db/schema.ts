import {
  boolean,
  customType,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  serial,
  smallint,
  text,
  timestamp,
} from "drizzle-orm/pg-core";
import type { Plan } from "../hall/layout";
import type { Offer } from "../lib/extras";
import type { Method, Status } from "../lib/orders";
import type { Line, Party } from "../lib/seats";

/** A moment, as milliseconds since 1970 like everywhere else in the code. */
const moment = (name?: string) =>
  name
    ? timestamp(name, { withTimezone: true, mode: "date" })
    : timestamp({ withTimezone: true, mode: "date" });

const bytes = customType<{ data: Uint8Array }>({ dataType: () => "bytea" });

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
  /** Photo of the building or the foyer. */
  picture: text().notNull().default(""),
  sort: integer().notNull().default(0),
  active: boolean().notNull().default(true),
  /** Does not exist. Only shown while the samples are on. */
  sample: boolean().notNull().default(false),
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
  /** First day in the cinema, "2026-12-26". Empty: coming, but nobody knows when. */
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

/** Seats that somebody has bought, reserved, or is paying for right now. */
export const orders = pgTable(
  "orders",
  {
    /** "C3-7KQ2XM", on the ticket. */
    id: text().primaryKey(),
    /** Part of the address of the ticket, and impossible to guess. */
    key: text().notNull().unique(),
    show: text()
      .notNull()
      .references(() => shows.id, { onDelete: "cascade" }),
    status: text().$type<Status>().notNull(),
    method: text().$type<Method>().notNull(),
    /** No real money, and no real seat. */
    test: boolean().notNull().default(false),
    seats: text().array().notNull(),
    party: jsonb().$type<Party>().notNull(),
    /** What was sold, with the prices of that day. */
    lines: jsonb().$type<Line[]>().notNull(),
    /** Rupees. */
    total: integer().notNull(),
    name: text().notNull().default(""),
    phone: text().notNull().default(""),
    email: text().notNull().default(""),
    /** What the payment company calls it. */
    payment: text().notNull().default(""),
    note: text().notNull().default(""),
    created: moment().notNull().defaultNow(),
    /** Until then the seats are kept for somebody who has not paid. */
    until: moment(),
    paid: moment(),
    /** When they came in. */
    used: moment(),
    /** The admin who sold it. Empty: bought on the site. */
    seller: text().notNull().default(""),
    /** Id of the offer that made it cheaper. */
    offer: text().notNull().default(""),
    /** When the food was handed out. */
    served: moment(),
    /** Whose profile it is in. Nobody needs an account to book. */
    person: text().references(() => people.id, { onDelete: "set null" }),
  },
  (table) => [
    index("orders_person").on(table.person),
    index("orders_show").on(table.show),
    index("orders_created").on(table.created),
  ],
);

/** One row for every seat that is gone. The key makes it impossible to sell a seat twice. */
export const orderSeats = pgTable(
  "order_seats",
  {
    show: text()
      .notNull()
      .references(() => shows.id, { onDelete: "cascade" }),
    seat: text().notNull(),
    order: text()
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
  },
  (table) => [
    primaryKey({ columns: [table.show, table.seat] }),
    index("order_seats_order").on(table.order),
  ],
);

/** Popcorn, drinks and everything else that the counter sells. */
export const foods = pgTable("foods", {
  id: text().primaryKey(),
  name: text().notNull(),
  text: text().notNull().default(""),
  /** "Popcorn", "Drinks". Everything with the same word stands together. */
  kind: text().notNull().default(""),
  /** Rupees. */
  price: integer().notNull(),
  picture: text().notNull().default(""),
  /** Cinemas that have it. Empty: all of them. */
  cinemas: text().array().notNull().default([]),
  sort: integer().notNull().default(0),
  active: boolean().notNull().default(true),
  asked: boolean().notNull().default(true),
  sample: boolean().notNull().default(false),
});

/** Something special: only words and a picture, or also less to pay. */
export const offers = pgTable("offers", {
  id: text().primaryKey(),
  title: text().notNull(),
  text: text().notNull().default(""),
  picture: text().notNull().default(""),
  /** In capital letters. Empty: nobody has to type anything. */
  code: text().notNull().default(""),
  cut: text().$type<Offer["cut"]>().notNull().default("none"),
  /** Per cent, or rupees. */
  value: integer().notNull().default(0),
  target: text().$type<Offer["target"]>().notNull().default("tickets"),
  cinemas: text().array().notNull().default([]),
  /** Days of the film. Empty: no limit. */
  first: text().notNull().default(""),
  last: text().notNull().default(""),
  /** 0 is Sunday. Empty: every day. */
  weekdays: integer().array().notNull().default([]),
  /** So many people at least. */
  least: integer().notNull().default(1),
  /** How often it can be used in all. 0: no limit. */
  most: integer().notNull().default(0),
  sort: integer().notNull().default(0),
  /** open: on the site. secret: only for people who know the code. off: for nobody. */
  state: text().$type<"open" | "secret" | "off">().notNull().default("open"),
  sample: boolean().notNull().default(false),
});

/**
 * How far people get who have said that they may be counted, see lib/steps.ts. The visitor is a
 * random number, and nothing connects it with a person or an order.
 */
export const visits = pgTable(
  "visits",
  {
    day: text().notNull(),
    visitor: text().notNull(),
    /** Empty for the visit itself. */
    film: text().notNull().default(""),
    step: smallint().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.day, table.visitor, table.film, table.step] }),
    index("visits_visitor").on(table.visitor),
  ],
);

/** Visitors with a profile. They sign in with Google, so there is no password to lose. */
export const people = pgTable("people", {
  id: text().primaryKey(),
  /** What Google calls them. It stays the same when their email changes. */
  google: text().notNull().unique(),
  email: text().notNull(),
  name: text().notNull(),
  picture: text().notNull().default(""),
  /** From their last booking, so that they type it once. */
  phone: text().notNull().default(""),
  created: moment().notNull().defaultNow(),
  seen: moment().notNull().defaultNow(),
});

/** Films that somebody wants to watch later. */
export const saves = pgTable(
  "saves",
  {
    person: text()
      .notNull()
      .references(() => people.id, { onDelete: "cascade" }),
    film: text()
      .notNull()
      .references(() => films.slug, { onDelete: "cascade" }),
    at: moment().notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.person, table.film] })],
);

/** owner: everything. manager: films, times, orders. door: checks tickets and nothing else. */
export type Role = "owner" | "manager" | "door";

export const admins = pgTable("admins", {
  id: text().primaryKey(),
  /** Always in small letters. */
  email: text().notNull().unique(),
  name: text().notNull(),
  /** See server/passwords.ts. Empty: signs in with Google only. */
  password: text().notNull().default(""),
  role: text().$type<Role>().notNull(),
  active: boolean().notNull().default(true),
  created: moment().notNull().defaultNow(),
  seen: moment(),
});

/** Somebody who is signed in on one device. The cookie has the token, we only keep its hash. */
export const sessions = pgTable("sessions", {
  token: text().primaryKey(),
  /** One of the two: somebody of the cinema, or a visitor. */
  admin: text().references(() => admins.id, { onDelete: "cascade" }),
  person: text().references(() => people.id, { onDelete: "cascade" }),
  device: text().notNull().default(""),
  created: moment().notNull().defaultNow(),
  expires: moment().notNull(),
});

/** Counts tries, so that nobody can guess passwords or codes. */
export const limits = pgTable("limits", {
  key: text().primaryKey(),
  count: integer().notNull(),
  until: moment().notNull(),
});

/**
 * Pictures from the admin panel. They are small and do not change, and in the database they are
 * part of every backup.
 */
export const media = pgTable("media", {
  /** Made from the content, so the same picture is only kept once. */
  id: text().primaryKey(),
  type: text().notNull(),
  data: bytes().notNull(),
  created: moment().notNull().defaultNow(),
});

/** Who changed what in the admin panel. */
export const history = pgTable("history", {
  id: serial().primaryKey(),
  at: moment().notNull().defaultNow(),
  who: text().notNull(),
  what: text().notNull(),
});

export type AdminRow = typeof admins.$inferSelect;
export type CinemaRow = typeof cinemas.$inferSelect;
export type HallRow = typeof halls.$inferSelect;
export type FilmRow = typeof films.$inferSelect;
export type ShowRow = typeof shows.$inferSelect;
export type OrderRow = typeof orders.$inferSelect;
export type PersonRow = typeof people.$inferSelect;
export type FoodRow = typeof foods.$inferSelect;
export type OfferRow = typeof offers.$inferSelect;
