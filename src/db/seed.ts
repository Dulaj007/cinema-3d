import { sampleCinemas, sampleFilms, sampleHalls } from "../data/samples";
import type { Db } from "./index";
import { cinemas, films, halls } from "./schema";

/** Fills a new database, so that a fresh start already looks like a cinema. */
export async function seed(db: Db) {
  await db.insert(cinemas).values(sampleCinemas);
  await db.insert(halls).values(sampleHalls);
  await db.insert(films).values(sampleFilms);
}
