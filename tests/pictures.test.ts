import { existsSync, statSync } from "node:fs";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { sampleFilms } from "@/data/samples";
import { picture, type Film } from "@/lib/film";

const films = sampleFilms as Film[];

const file = (path: string) => `public${path}`;

describe("pictures", () => {
  it.each(films.map((film) => [film.title, film] as const))(
    "are complete and small: %s",
    async (_, film) => {
      for (const kind of ["poster", "wide", "screen", "seat"] as const) {
        const path = file(picture(film, kind));
        expect(existsSync(path), path).toBe(true);
        expect(statSync(path).size, path).toBeLessThan(420 * 1024);
      }
      const { width, height } = await sharp(file(picture(film, "screen"))).metadata();
      // The screen of the hall is 2.31 times as wide as high.
      expect(width / height).toBeCloseTo(2.31, 1);
      const og = await sharp(file(film.og)).metadata();
      expect([og.width, og.height]).toEqual([1200, 630]);
    },
  );

  it("have accents that can be read on the dark page", () => {
    const light = (hex: string) =>
      [1, 3, 5]
        .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
        .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
        .reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
    for (const film of films)
      expect(
        (light(film.accent) + 0.05) / (light("#0c0a0f") + 0.05),
        film.title,
      ).toBeGreaterThan(4.5);
  });
});
