import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchPicture, lookUp, youtubeId } from "@/server/lookup";

/** Answers instead of the film databases: the first entry whose key is part of the address. */
function internet(pages: Record<string, unknown>) {
  const asked: string[] = [];
  vi.stubGlobal("fetch", async (address: string) => {
    asked.push(address);
    const key = Object.keys(pages).find((part) => address.includes(part));
    return key
      ? Response.json(pages[key])
      : new Response("nobody is here", { status: 404 });
  });
  return asked;
}
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const claim = (value: unknown, more = {}) => ({
  rank: "normal",
  mainsnak: { datavalue: { value } },
  ...more,
});
const day = (time: string, place?: string, precision = 11) =>
  claim(
    { time: `+${time}T00:00:00Z`, precision },
    place && { qualifiers: { P291: [{ datavalue: { value: { id: place } } }] } },
  );

const wikidata = {
  "list=search": { query: { search: [{ title: "Q1" }] } },
  "props=labels%7Cclaims": {
    entities: {
      Q1: {
        labels: { en: { value: "The Slow Train" } },
        sitelinks: { enwiki: { title: "The Slow Train" } },
        claims: {
          P345: [claim("tt1234567")],
          P577: [
            day("2026-11-20"),
            day("2026-12-04", "Q854"),
            day("2026-01-01", undefined, 9),
          ],
          P2047: [
            claim({ amount: "+104", unit: "http://www.wikidata.org/entity/Q7727" }),
          ],
          P57: [claim({ id: "Q2" })],
          P161: [claim({ id: "Q3" }), claim({ id: "Q4" })],
          P136: [claim({ id: "Q5" })],
        },
      },
    },
  },
  "props=labels": {
    entities: {
      Q2: { labels: { en: { value: "Kamala Silva" } } },
      Q3: { labels: { mul: { value: "Ruwan Dias" } } },
      Q4: {},
      Q5: { labels: { en: { value: "comedy film" } } },
    },
  },
  "page/summary/The_Slow_Train": { extract: "A train that is late." },
};

describe("looking up a film", () => {
  it("reads a film from Wikidata by its number at IMDb", async () => {
    const asked = internet(wikidata);
    const answer = await lookUp("https://www.imdb.com/title/tt1234567/?ref_=nv");
    expect(answer).toMatchObject({
      film: {
        source: "Wikidata",
        title: "The Slow Train",
        // The day in Sri Lanka, although it opened earlier somewhere else.
        release: "2026-12-04",
        runtime: 104,
        director: "Kamala Silva",
        cast: ["Ruwan Dias"],
        genres: ["Comedy"],
        story: "A train that is late.",
        imdb: "tt1234567",
      },
    });
    expect(asked.some((address) => address.includes("imdb.com"))).toBe(false);
  });

  it("lets somebody choose when several films have the name", async () => {
    internet({
      "list=search": { query: { search: [{ title: "Q1" }, { title: "Q9" }] } },
      "props=labels%7Cdescriptions": {
        entities: {
          Q1: {
            labels: { en: { value: "Home" } },
            descriptions: { en: { value: "2009 film" } },
          },
          Q9: {},
        },
      },
    });
    expect(await lookUp("Home")).toEqual({
      candidates: [
        { link: "https://www.wikidata.org/wiki/Q1", title: "Home", note: "2009 film" },
        { link: "https://www.wikidata.org/wiki/Q9", title: "Q9", note: "" },
      ],
    });
  });

  it("takes the poster, the still and the official trailer from TMDB", async () => {
    vi.stubEnv("TMDB_TOKEN", "a".repeat(32));
    const asked = internet({
      "/find/tt1234567": { movie_results: [{ id: 7 }] },
      "/movie/7": {
        title: "The Slow Train",
        release_date: "2026-11-20",
        runtime: 104,
        overview: "A train that is late.",
        tagline: "Wait for it.",
        genres: [{ name: "Comedy" }],
        spoken_languages: [{ english_name: "Sinhala" }],
        production_countries: [{ name: "Sri Lanka" }],
        imdb_id: "tt1234567",
        poster_path: "/poster.jpg",
        backdrop_path: "/still.jpg",
        credits: {
          cast: [{ name: "Ruwan Dias" }],
          crew: [
            { name: "Kamala Silva", job: "Director" },
            { name: "Somebody Else", job: "Editor" },
          ],
        },
        videos: {
          results: [
            { site: "YouTube", type: "Trailer", key: "fan-made-xx", official: false },
            { site: "YouTube", type: "Trailer", key: "official-xx", official: true },
          ],
        },
        release_dates: {
          results: [
            { iso_3166_1: "GB", release_dates: [{ certification: "12A" }] },
            {
              iso_3166_1: "LK",
              release_dates: [
                { certification: "", release_date: "2026-12-04T00:00:00.000Z" },
              ],
            },
          ],
        },
      },
    });
    expect(await lookUp("tt1234567")).toMatchObject({
      film: {
        source: "TMDB",
        release: "2026-12-04",
        rating: "12A",
        director: "Kamala Silva",
        trailer: "official-xx",
        poster: "https://image.tmdb.org/t/p/w780/poster.jpg",
        wide: "https://image.tmdb.org/t/p/original/still.jpg",
      },
    });
    expect(asked[0]).toContain("api_key=");
  });

  it("says what to do when it cannot help", async () => {
    const asked = internet({});
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await lookUp("https://example.com/film")).toHaveProperty("error");
    expect(await lookUp(" ")).toHaveProperty("error");
    expect(asked).toEqual([]);
    expect(await lookUp("tt1234567")).toEqual({
      error:
        "The film database does not answer right now. Please fill in the form by hand.",
    });
  });

  it("fetches pictures from TMDB and from nowhere else", async () => {
    const asked = internet({});
    for (const address of [
      "http://127.0.0.1/secret.png",
      "https://image.tmdb.org.example.com/t/p/w780/a.jpg",
      "https://image.tmdb.org/t/p/w780/../../admin.jpg",
      "https://image.tmdb.org@example.com/t/p/w780/a.jpg",
    ])
      expect(await fetchPicture(address)).toBeUndefined();
    expect(asked).toEqual([]);
  });
});

describe("the address of a trailer", () => {
  it.each([
    "https://www.youtube.com/watch?v=abcdefghijk",
    "https://www.youtube.com/watch?list=x&v=abcdefghijk&t=3",
    "https://youtu.be/abcdefghijk?si=zz",
    "https://www.youtube-nocookie.com/embed/abcdefghijk",
    "https://youtube.com/shorts/abcdefghijk",
    "abcdefghijk",
  ])("is found in %s", (text) => expect(youtubeId(text)).toBe("abcdefghijk"));
  it("is empty for anything else", () => {
    expect(youtubeId("https://vimeo.com/12345")).toBe("");
    expect(youtubeId("javascript:alert(1)")).toBe("");
  });
});
