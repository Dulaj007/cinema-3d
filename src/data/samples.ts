import { blank } from "../hall/plan";
import type {
  CinemaRow,
  FilmRow,
  films as filmTable,
  foods as foodTable,
  halls as hallTable,
  offers as offerTable,
} from "../db/schema";

/**
 * What a new database starts with, so that there is something to see. Sources of the facts about
 * the cinema are listed in docs/FACTS.md. The admin panel removes all of this with one button.
 */
export const sampleCinemas: (Partial<CinemaRow> &
  Pick<CinemaRow, "id" | "name" | "short" | "town" | "address">)[] = [
  {
    id: "misty-lite",
    name: "Misty Lite 3D Cinema",
    short: "Misty Lite",
    town: "Nawalapitiya",
    address: "Super Commercial Complex, 3rd floor\nNawalapitiya, Central Province",
    region: "Central Province",
    phone: "070 473 2132",
    email: "info@litecinemas.lk",
    whatsapp: "https://chat.whatsapp.com/FMVGnUYfIMh3y4MBYp9TNZ",
    directions: "https://maps.app.goo.gl/dVsQGZuLFUVaD8FH8",
    lat: 7.0181561,
    lng: 80.4927826,
    equipment: ["2K projection", "Dolby 7.1 sound", "3D films", "Air conditioning"],
  },
  {
    id: "lakeside",
    name: "Lakeside Cinema",
    short: "Lakeside",
    town: "Kandy",
    address: "An example, this cinema does not exist\nKandy, Central Province",
    region: "Central Province",
    about:
      "An example of a second cinema with two halls of its own, drawn in the admin panel.",
    equipment: ["4K laser projection", "Surround sound", "3D films", "Couple boxes"],
    sort: 1,
    sample: true,
  },
];

export const sampleHalls: (typeof hallTable.$inferInsert)[] = [
  {
    id: "misty-lite-1",
    cinema: "misty-lite",
    name: "Hall 1",
    plan: { model: "measured" },
    prices: { adult: 800, child: 400, box: 1800 },
    sample: true,
  },
  {
    id: "lakeside-1",
    cinema: "lakeside",
    name: "Hall 1",
    plan: {
      ...blank({ rows: 12, seats: 22, aisles: 2, boxes: 1 }),
      rise: 0.24,
      screen: 13.5,
    },
    prices: { adult: 1200, child: 700, box: 2800 },
    sort: 0,
    sample: true,
  },
  {
    id: "lakeside-2",
    cinema: "lakeside",
    name: "Lounge",
    plan: {
      ...blank({ rows: 4, seats: 12, aisles: 1, boxes: 2 }),
      rise: 0.3,
      pitch: 1.25,
      screen: 7.2,
      front: 4.6,
    },
    prices: { adult: 1600, child: 1000, box: 3600 },
    sort: 1,
    sample: true,
  },
];

type Sample = Pick<
  FilmRow,
  | "slug"
  | "title"
  | "release"
  | "languages"
  | "genres"
  | "director"
  | "cast"
  | "line"
  | "story"
  | "accent"
  | "focus"
> & { runtime?: number; rating?: string; trailer?: string };

/**
 * Newest first. Dates, running times and names are the ones of the Lite Cinemas programme. The
 * trailers are on the channels of the studios, or of a cinema that shows the film.
 */
const films: Sample[] = [
  {
    slug: "shrek-5",
    title: "Shrek 5",
    release: "2027-06-30",
    languages: ["English"],
    genres: ["Comedy", "Animation", "Family"],
    director: "Walt Dohrn, Conrad Vernon",
    cast: ["Mike Myers", "Eddie Murphy", "Cameron Diaz", "Zendaya"],
    line: "Back out of the swamp.",
    story:
      "Shrek, Donkey and Fiona are on the road again, and this time the children come along. Felicia has left the swamp to learn magic, and the family travels to the city of Further, Further Away to bring her home.",
    accent: "#86c546",
    focus: "68% 50%",
  },
  {
    slug: "spider-man-beyond-the-spider-verse",
    title: "Spider-Man: Beyond the Spider-Verse",
    release: "2027-06-16",
    languages: ["English"],
    genres: ["Animation", "Action", "Science fiction"],
    director: "Bob Persichetti, Justin K. Thompson",
    cast: ["Shameik Moore", "Hailee Steinfeld", "Oscar Isaac", "Brian Tyree Henry"],
    line: "Wrong universe. No way home.",
    story:
      "Miles is trapped in a world that never had a Spider-Man. The Prowler wears his face, the Spider Society is after him, and his father's life depends on how fast he finds the way back.",
    accent: "#d763ca",
    focus: "62% 50%",
  },
  {
    slug: "godzilla-x-kong-supernova",
    title: "Godzilla x Kong: Supernova",
    release: "2027-03-24",
    languages: ["English"],
    genres: ["Action", "Science fiction"],
    director: "Grant Sputore",
    cast: ["Kaitlyn Dever", "Jack O'Connell", "Dan Stevens", "Sam Neill"],
    line: "Something bigger than both of them.",
    story:
      "Crystal meteors fall from the sky, and they are only the first sign. Humans and Titans have to stand together. Then Kong is infected by the enemy that came to destroy Godzilla.",
    accent: "#4eb0ea",
    focus: "58% 50%",
    trailer: "R5e8m-LqE5E",
  },
  {
    slug: "sonic-the-hedgehog-4",
    title: "Sonic the Hedgehog 4",
    release: "2027-03-11",
    languages: ["English"],
    genres: ["Action", "Comedy", "Family"],
    director: "Jeff Fowler",
    cast: ["Ben Schwartz", "Jim Carrey", "Kristen Bell", "Keanu Reeves"],
    line: "Faster than history.",
    story:
      "Life in Green Hills is quiet until a hedgehog with a very large hammer turns up. Her name is Amy, and she knows that Dr. Robotnik is alive and wants to rewrite the past.",
    accent: "#3fce52",
    focus: "70% 50%",
    trailer: "a-bChZruHd0",
  },
  {
    slug: "ice-age-boiling-point",
    title: "Ice Age: Boiling Point",
    release: "2027-01-28",
    runtime: 103,
    languages: ["English"],
    genres: ["Animation", "Adventure", "Family"],
    director: "John Donkin",
    cast: ["Ray Romano", "John Leguizamo", "Denis Leary", "Queen Latifah"],
    line: "The herd gets into hot water.",
    story:
      "Manny, Sid, Diego and Ellie set out for parts of the Lost World that nobody has seen, full of dinosaurs and lava. Scrat only wants his acorn, and this time he is not the only Scrat.",
    accent: "#ef8f4e",
    focus: "55% 40%",
    trailer: "e67Qtn_3hkc",
  },
  {
    slug: "the-angry-birds-movie-3",
    title: "The Angry Birds Movie 3",
    release: "2027-01-01",
    runtime: 96,
    rating: "PG",
    languages: ["English"],
    genres: ["Animation", "Comedy", "Family"],
    director: "John Rice",
    cast: ["Jason Sudeikis", "Josh Gad", "Danny McBride", "Emma Myers"],
    line: "Saving the world is easy. Try raising chicks.",
    story:
      "Red has handled pigs, eagles and an ice volcano. Now comes the hard part: being a father, while the world needs saving once more.",
    accent: "#ffc53a",
    focus: "50% 40%",
    trailer: "j38tT6pTTjU",
  },
  {
    slug: "king",
    title: "King",
    release: "2026-12-25",
    runtime: 197,
    rating: "PG",
    languages: ["Hindi", "Tamil"],
    genres: ["Action", "Thriller"],
    director: "Siddharth Anand",
    cast: ["Shah Rukh Khan", "Suhana Khan", "Deepika Padukone", "Abhishek Bachchan"],
    line: "One teacher. One student. No way back.",
    story:
      "A mentor and his student set out on a journey that nobody expects them to survive. Everything he knows about staying alive, she has to learn on the way.",
    accent: "#ff4b5c",
    focus: "46% 40%",
    trailer: "gi72i9kteVA",
  },
  {
    slug: "avengers-doomsday",
    title: "Avengers: Doomsday",
    release: "2026-12-17",
    runtime: 150,
    rating: "PG",
    languages: ["English", "Tamil"],
    genres: ["Action", "Science fiction"],
    director: "Anthony Russo, Joe Russo",
    cast: ["Robert Downey Jr.", "Chris Evans", "Chris Hemsworth", "Pedro Pascal"],
    line: "Three universes. One Doom.",
    story:
      "Heroes from three universes are on a collision course. Between them stands Victor von Doom, a threat that none of them has ever met.",
    accent: "#35c6d6",
    focus: "50% 20%",
    trailer: "Wb8Tq_HD4E8",
  },
  {
    slug: "eka-gei-sokari",
    title: "Eka Gei Sokari",
    release: "2026-12-04",
    runtime: 115,
    rating: "PG",
    languages: ["Sinhala"],
    genres: ["Drama", "History"],
    director: "Jackson Anthony",
    cast: [
      "Udari Warnakulasooriya",
      "Akhila Dhanuddhara",
      "Sajitha Anthony",
      "Wilson Gunaratne",
    ],
    line: "One house in Wellassa. Two brothers. One Sokari.",
    story:
      "The 1930s, in a hill village called Akiriyankumbura. Sedera Menike is beautiful, and her brothers Dingira and Dungura watch over her every step.",
    accent: "#e6b771",
    focus: "66% 40%",
    trailer: "fX3FsMZ7Vdg",
  },
];

/** The same films with their pictures, as rows of the database. */
export const sampleFilms: (typeof filmTable.$inferInsert)[] = films.map((film) => {
  const file = (name: string) => `/films/${film.slug}/${name}`;
  return {
    ...film,
    poster: file("poster.webp"),
    wide: file("wide.webp"),
    screen: file("screen.webp"),
    seat: file("seat.webp"),
    og: file("og.jpg"),
    sample: true,
  };
});

/** Food and prices that are made up. The pictures are our own, see art/food.py. */
export const sampleFoods: (typeof foodTable.$inferInsert)[] = (
  [
    ["popcorn", "Salted popcorn", "Large, with butter.", "Popcorn", 650],
    ["caramel", "Caramel popcorn", "Large, sweet and crunchy.", "Popcorn", 750],
    ["cola", "Cola", "Half a litre, with ice.", "Drinks", 350],
    ["iced-tea", "Ceylon iced tea", "Brewed here, with lemon.", "Drinks", 400],
    ["rolls", "Chinese rolls", "Three, with chilli sauce.", "Snacks", 480],
    ["nachos", "Nachos", "With warm cheese.", "Snacks", 700],
    ["combo", "Popcorn for two", "One large popcorn, two colas.", "Together", 1200],
  ] as const
).map(([id, name, text, kind, price], sort) => ({
  id,
  name,
  text,
  kind,
  price,
  sort,
  picture: `/food/${id}.webp`,
  sample: true,
}));

export const sampleOffers: (typeof offerTable.$inferInsert)[] = [
  {
    id: "cheap-tuesday",
    sort: 0,
    sample: true,
    title: "Cheap Tuesday",
    text: "Every film, every seat, a fifth off.",
    picture: "/food/offer-tickets.webp",
    cut: "percent",
    value: 20,
    target: "tickets",
    weekdays: [2],
  },
  {
    id: "all-together",
    sort: 1,
    sample: true,
    title: "All together",
    text: "Come with four or more, and the popcorn costs less.",
    picture: "/food/offer-family.webp",
    cut: "amount",
    value: 500,
    target: "food",
    least: 4,
  },
  {
    id: "hello",
    sort: 2,
    sample: true,
    title: "Say hello",
    text: "Type the code when you book. It counts for tickets and food.",
    picture: "/food/offer-late.webp",
    code: "HELLO10",
    cut: "percent",
    value: 10,
    target: "all",
  },
];
