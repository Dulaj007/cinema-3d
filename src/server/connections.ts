import "server-only";
import { storage } from "@/db";
import { SITE_URL } from "./url";

/** Everything outside of this program, and whether it is connected. Never shows a secret. */
export const connections = () => [
  {
    name: "Database",
    on: storage === "postgres",
    state: storage === "postgres" ? "Connected" : "Files on this computer",
    text: "Films, times, orders and everything else. Use a real one as soon as the site is public, and switch on its backups.",
    keys: ["DATABASE_URL"],
    steps: "On Vercel: Storage, create a Postgres (Neon), connect it to the project.",
  },
  {
    name: "Address of the site",
    on: !SITE_URL.includes("localhost"),
    state: SITE_URL,
    text: "Used in search results, chats and for the way back from a payment.",
    keys: ["NEXT_PUBLIC_SITE_URL"],
    steps: "On Vercel it is known already. Set it when you use your own domain.",
  },
  {
    name: "TMDB, film facts and posters",
    on: Boolean(process.env.TMDB_TOKEN),
    state: process.env.TMDB_TOKEN ? "Connected" : "Not connected",
    text: "Fills in a film with its poster, still and trailer from a link or a name. Without it the facts come from Wikidata, and pictures are uploaded by hand.",
    keys: ["TMDB_TOKEN"],
    steps:
      "Free: make an account on themoviedb.org, open Settings, API, and copy the key or the token.",
  },
];
