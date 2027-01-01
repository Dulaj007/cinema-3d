import {
  sampleCinemas,
  sampleFilms,
  sampleFoods,
  sampleHalls,
  sampleOffers,
} from "../data/samples";
import type { Db } from "./index";
import { cinemas, films, foods, halls, offers } from "./schema";

/** Fills a new database, so that a fresh start already looks like a cinema. */
export async function seed(db: Db) {
  await db.insert(cinemas).values(sampleCinemas);
  await db.insert(halls).values(sampleHalls);
  await db.insert(films).values(sampleFilms);
  await db.insert(foods).values(sampleFoods);
  await db.insert(offers).values(sampleOffers);
}
