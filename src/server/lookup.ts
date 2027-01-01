import "server-only";

/**
 * Fills in a film from what somebody pasted: the address of a film on IMDb, TMDB or Wikipedia, or
 * just its name. IMDb does not allow programs to read its pages, so the number in the address is
 * looked up in two sources that are made for programs: TMDB when there is a key, and Wikidata
 * together with Wikipedia, which needs none.
 */
export interface Found {
  /** Where the facts are from. */
  source: "TMDB" | "Wikidata";
  title: string;
  release: string;
  runtime: number | null;
  rating: string;
  languages: string[];
  genres: string[];
  country: string;
  director: string;
  cast: string[];
  line: string;
  story: string;
  imdb: string;
  trailer: string;
  /** Addresses of pictures at TMDB. They are fetched when the film is saved. */
  poster: string;
  wide: string;
}

/** Several films with that name. */
export interface Candidate {
  /** Goes back into lookUp(). */
  link: string;
  title: string;
  note: string;
}

export type Answer = { film: Found } | { candidates: Candidate[] } | { error: string };

const TMDB = "https://api.themoviedb.org/3";
export const TMDB_PICTURES = "https://image.tmdb.org/t/p/";
const WIKIDATA = "https://www.wikidata.org/w/api.php";
const WIKIPEDIA = "https://en.wikipedia.org";

async function ask<T>(address: string, headers: HeadersInit = {}): Promise<T> {
  const response = await fetch(address, {
    headers: { "User-Agent": "Cinema3D/3.0 (film lookup)", ...headers },
    signal: AbortSignal.timeout(8000),
    cache: "no-store",
  });
  if (!response.ok)
    throw new Error(`${new URL(address).host} answers ${response.status}`);
  return response.json() as Promise<T>;
}

export const canUseTmdb = () => Boolean(process.env.TMDB_TOKEN);

export async function lookUp(text: string): Promise<Answer> {
  const wanted = text.trim();
  if (wanted.length < 2) return { error: "Paste a link or type the name of a film." };
  const imdb = wanted.match(/\btt\d{7,10}\b/)?.[0];
  const tmdb = wanted.match(/themoviedb\.org\/movie\/(\d+)/)?.[1];
  const item = wanted.match(/wikidata\.org\/(?:wiki|entity)\/(Q\d+)/)?.[1];
  const article = wanted.match(/en\.(?:m\.)?wikipedia\.org\/wiki\/([^?#\s]+)/)?.[1];
  if (/^https?:/.test(wanted) && !imdb && !tmdb && !item && !article)
    return {
      error:
        "This site does not say which film it is in a way we can read. Use a link from IMDb, TMDB or Wikipedia, or type the name.",
    };
  try {
    if (canUseTmdb() && !item && !article) return await fromTmdb(wanted, imdb, tmdb);
    if (tmdb) return await fromWikidata(`haswbstatement:P4947=${tmdb}`);
    if (imdb) return await fromWikidata(`haswbstatement:P345=${imdb}`);
    if (item) return { film: await wikidataFilm(item) };
    if (article) {
      const { query } = await ask<{
        query: { pages: Record<string, { pageprops?: { wikibase_item?: string } }> };
      }>(
        `${WIKIPEDIA}/w/api.php?action=query&prop=pageprops&redirects=1&format=json&titles=${encodeURIComponent(decodeURIComponent(article))}`,
      );
      const found = Object.values(query.pages)[0]?.pageprops?.wikibase_item;
      return found ? { film: await wikidataFilm(found) } : none;
    }
    return await fromWikidata(
      `${wanted} haswbstatement:P31=Q11424|P31=Q202866|P31=Q24856|P31=Q29168811`,
    );
  } catch (error) {
    console.error("Film lookup:", error);
    return {
      error:
        "The film database does not answer right now. Please fill in the form by hand.",
    };
  }
}

const none = { error: "Nothing found. Please fill in the form by hand." };

// TMDB ------------------------------------------------------------------------------------------

interface TmdbFilm {
  title: string;
  release_date: string;
  runtime: number;
  overview: string;
  tagline: string;
  genres: { name: string }[];
  spoken_languages: { english_name: string }[];
  original_language: string;
  production_countries: { name: string }[];
  imdb_id: string;
  poster_path: string;
  backdrop_path: string;
  credits: {
    cast: { name: string }[];
    crew: { name: string; job: string }[];
  };
  videos: {
    results: { site: string; type: string; key: string; official: boolean }[];
  };
  release_dates: {
    results: {
      iso_3166_1: string;
      release_dates: { certification: string; release_date: string }[];
    }[];
  };
}

function tmdb<T>(path: string, values: Record<string, string> = {}) {
  const token = process.env.TMDB_TOKEN!;
  // TMDB has a short key and a long token, and people copy either of them.
  const short = token.length < 40;
  const query = new URLSearchParams({ ...values, ...(short && { api_key: token }) });
  return ask<T>(
    `${TMDB}${path}?${query}`,
    short ? {} : { Authorization: `Bearer ${token}` },
  );
}

async function fromTmdb(text: string, imdb?: string, id?: string): Promise<Answer> {
  if (imdb) {
    const { movie_results } = await tmdb<{ movie_results: { id: number }[] }>(
      `/find/${imdb}`,
      { external_source: "imdb_id" },
    );
    if (!movie_results.length) return none;
    return { film: await tmdbFilm(String(movie_results[0].id)) };
  }
  if (id) return { film: await tmdbFilm(id) };
  const { results } = await tmdb<{
    results: { id: number; title: string; release_date?: string; overview: string }[];
  }>("/search/movie", { query: text });
  if (!results.length) return none;
  if (results.length === 1) return { film: await tmdbFilm(String(results[0].id)) };
  return {
    candidates: results.slice(0, 6).map((film) => ({
      link: `https://www.themoviedb.org/movie/${film.id}`,
      title: film.title,
      note: [film.release_date?.slice(0, 4), film.overview.slice(0, 90)]
        .filter(Boolean)
        .join(", "),
    })),
  };
}

async function tmdbFilm(id: string): Promise<Found> {
  const film = await tmdb<TmdbFilm>(`/movie/${id}`, {
    append_to_response: "credits,videos,release_dates",
  });
  const inCountry = (code: string) =>
    film.release_dates.results.find((entry) => entry.iso_3166_1 === code)
      ?.release_dates ?? [];
  const trailers = film.videos.results.filter(
    (video) => video.site === "YouTube" && video.type === "Trailer",
  );
  return {
    source: "TMDB",
    title: film.title,
    // Sri Lanka first, then the day on which the film opened anywhere.
    release: (inCountry("LK")[0]?.release_date ?? film.release_date ?? "").slice(0, 10),
    runtime: film.runtime || null,
    rating:
      ["LK", "GB", "US"]
        .flatMap((code) => inCountry(code).map((entry) => entry.certification))
        .find(Boolean) ?? "",
    languages: film.spoken_languages.map((language) => language.english_name).slice(0, 4),
    genres: film.genres.map((genre) => genre.name),
    country: film.production_countries.map((country) => country.name).join(", "),
    director: film.credits.crew
      .filter((person) => person.job === "Director")
      .map((person) => person.name)
      .join(", "),
    cast: film.credits.cast.slice(0, 8).map((person) => person.name),
    line: film.tagline,
    story: film.overview,
    imdb: film.imdb_id ?? "",
    trailer: (trailers.find((video) => video.official) ?? trailers[0])?.key ?? "",
    poster: film.poster_path ? `${TMDB_PICTURES}w780${film.poster_path}` : "",
    wide: film.backdrop_path ? `${TMDB_PICTURES}original${film.backdrop_path}` : "",
  };
}

// Wikidata and Wikipedia ------------------------------------------------------------------------

interface Claim {
  rank: string;
  mainsnak: { datavalue?: { value: unknown } };
  qualifiers?: Record<string, { datavalue?: { value: unknown } }[]>;
}
interface Entity {
  labels?: Record<string, { value: string }>;
  descriptions?: Record<string, { value: string }>;
  claims?: Record<string, Claim[]>;
  sitelinks?: Record<string, { title: string }>;
}

async function entities(ids: string[], props: string) {
  if (!ids.length) return {};
  const query = new URLSearchParams({
    action: "wbgetentities",
    format: "json",
    languages: "en|mul",
    sitefilter: "enwiki",
    ids: ids.slice(0, 50).join("|"),
    props,
  });
  return (await ask<{ entities: Record<string, Entity> }>(`${WIKIDATA}?${query}`))
    .entities;
}

const label = (entity?: Entity) =>
  entity?.labels?.en?.value ?? entity?.labels?.mul?.value ?? "";

async function fromWikidata(search: string): Promise<Answer> {
  const query = new URLSearchParams({
    action: "query",
    list: "search",
    format: "json",
    srlimit: "6",
    srsearch: search,
  });
  const answer = await ask<{ query: { search: { title: string }[] } }>(
    `${WIKIDATA}?${query}`,
  );
  const ids = answer.query.search.map(({ title }) => title);
  if (!ids.length) return none;
  if (ids.length === 1) return { film: await wikidataFilm(ids[0]) };
  const found = await entities(ids, "labels|descriptions");
  return {
    candidates: ids.map((id) => ({
      link: `https://www.wikidata.org/wiki/${id}`,
      title: label(found[id]) || id,
      note: found[id]?.descriptions?.en?.value ?? "",
    })),
  };
}

async function wikidataFilm(id: string): Promise<Found> {
  const entity = (await entities([id], "labels|claims|sitelinks"))[id] ?? {};
  const claims = (property: string) => {
    const all = (entity.claims?.[property] ?? []).filter(
      (claim) => claim.rank !== "deprecated" && claim.mainsnak.datavalue,
    );
    const best = all.filter((claim) => claim.rank === "preferred");
    return best.length ? best : all;
  };
  const ids = (property: string, most: number) =>
    claims(property)
      .slice(0, most)
      .map((claim) => (claim.mainsnak.datavalue!.value as { id: string }).id);
  const words = (property: string) =>
    claims(property).map((claim) => String(claim.mainsnak.datavalue!.value));

  const people = { director: ids("P57", 3), cast: ids("P161", 8) };
  const kinds = {
    genre: ids("P136", 4),
    language: ids("P364", 3),
    country: ids("P495", 2),
  };
  const article = entity.sitelinks?.enwiki?.title;
  const [names, story] = await Promise.all([
    entities([...Object.values(people), ...Object.values(kinds)].flat(), "labels"),
    article
      ? ask<{ extract?: string }>(
          `${WIKIPEDIA}/api/rest_v1/page/summary/${encodeURIComponent(article.replaceAll(" ", "_"))}`,
        ).then(
          ({ extract }) => extract ?? "",
          () => "",
        )
      : "",
  ]);
  const named = (list: string[]) =>
    list.map((entry) => label(names[entry])).filter(Boolean);
  const capital = (text: string) => text[0].toUpperCase() + text.slice(1);

  // Only complete days count: precision 11. Sri Lanka first, then the earliest one.
  const days = claims("P577")
    .map((claim) => ({
      ...(claim.mainsnak.datavalue!.value as { time: string; precision: number }),
      here: claim.qualifiers?.P291?.some(
        (place) => (place.datavalue?.value as { id?: string })?.id === "Q854",
      ),
    }))
    .filter(({ precision }) => precision === 11)
    .sort(
      (a, b) => Number(b.here ?? 0) - Number(a.here ?? 0) || a.time.localeCompare(b.time),
    );
  const minutes = claims("P2047")[0]?.mainsnak.datavalue?.value as
    { amount: string; unit: string } | undefined;
  return {
    source: "Wikidata",
    title: label(entity),
    release: days[0]?.time.slice(1, 11) ?? "",
    runtime: minutes?.unit.endsWith("Q7727") ? Math.round(Number(minutes.amount)) : null,
    rating: "",
    languages: named(kinds.language),
    genres: named(kinds.genre).map((name) =>
      capital(name.replace(/ (?:film|movie|television series)$/i, "")),
    ),
    country: named(kinds.country).join(", "),
    director: named(people.director).join(", "),
    cast: named(people.cast),
    line: "",
    story,
    imdb: words("P345")[0] ?? "",
    trailer: "",
    poster: "",
    wide: "",
  };
}

/** A picture that lookUp() has found. Nothing else can be fetched through this. */
export async function fetchPicture(address: string) {
  if (!/^https:\/\/image\.tmdb\.org\/t\/p\/\w+\/\w+\.(?:jpg|png)$/.test(address))
    return undefined;
  const response = await fetch(address, { signal: AbortSignal.timeout(15_000) });
  if (!response.ok) return undefined;
  return new Uint8Array(await response.arrayBuffer());
}

/** The eleven letters of a video, from any kind of YouTube address. */
export const youtubeId = (text: string) =>
  text.match(
    /(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:\S*&)?v=|embed\/|shorts\/|live\/|v\/))([\w-]{11})/,
  )?.[1] ?? (/^[\w-]{11}$/.test(text) ? text : "");
