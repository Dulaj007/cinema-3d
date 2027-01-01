"use server";

import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { reader, slugOf, type State } from "@/admin/state";
import { db } from "@/db";
import { films, shows } from "@/db/schema";
import { isDay } from "@/lib/time";
import { changed } from "@/server/changed";
import { fetchPicture, lookUp, youtubeId, type Answer } from "@/server/lookup";
import { accentOf, readPicture, savePoster, saveStill } from "@/server/pictures";
import { note, requireAdmin } from "@/server/sessions";

export async function findFilm(text: string): Promise<Answer> {
  await requireAdmin("manager");
  return lookUp(String(text).slice(0, 300));
}

/** An upload, or else the picture that the film database has. */
async function pictureOf(data: FormData, name: string) {
  const { text, file } = reader(data);
  const sent = file(name);
  if (sent) {
    const picture = await readPicture(sent);
    if (!picture) throw new Error("not a picture");
    return picture;
  }
  const found = text(`${name}-now`);
  return found.startsWith("https://") ? fetchPicture(found) : undefined;
}

export async function saveFilm(_: State, data: FormData): Promise<State> {
  const me = await requireAdmin("manager");
  const { text, list, number, on } = reader(data);
  const old = text("slug");
  const title = text("title", 120);
  const release = on("unknown") ? "" : text("release");
  const trailer = text("trailer", 200);
  const runtime = number("runtime") ?? null;
  const fields = {
    ...(!title && { title: "A film needs a name." }),
    ...(!on("unknown") &&
      !isDay(release) && {
        release: "Choose the first day, or say that it is not known yet.",
      }),
    ...(trailer &&
      !youtubeId(trailer) && { trailer: "This is not the address of a YouTube video." }),
    ...(runtime !== null &&
      (runtime < 1 || runtime > 600) && { runtime: "Minutes, for example 142." }),
  };
  if (Object.keys(fields).length) return { fields: fields as Record<string, string> };

  const database = await db();
  const [before] = old
    ? await database.select().from(films).where(eq(films.slug, old))
    : [undefined];
  if (old && !before) return { error: "This film does not exist any more." };

  let poster: Uint8Array | undefined;
  let still: Uint8Array | undefined;
  try {
    [poster, still] = await Promise.all([
      pictureOf(data, "poster"),
      pictureOf(data, "wide"),
    ]);
  } catch {
    return { error: "One of the pictures cannot be read. Please try another file." };
  }
  // No new picture and no old one either: somebody took it away.
  const kept = (name: "poster" | "wide") =>
    before?.[name] && text(`${name}-now`) === before[name];
  const accent = text("accent");
  const values = {
    title,
    release,
    runtime,
    rating: text("rating", 20),
    languages: list("languages"),
    genres: list("genres"),
    director: text("director", 200),
    cast: list("cast"),
    line: text("line", 160),
    story: text("story", 3000),
    country: text("country", 120),
    imdb: text("imdb").match(/tt\d{7,10}/)?.[0] ?? "",
    trailer: youtubeId(trailer),
    focus: /^\d{1,3}% \d{1,3}%$/.test(text("focus")) ? text("focus") : "50% 50%",
    hidden: !on("shown"),
    // New pictures bring a new colour, unless somebody has just chosen one.
    accent:
      (poster || still) && accent === text("accent-was")
        ? await accentOf(...[poster, still].filter((picture) => picture !== undefined))
        : /^#[0-9a-f]{6}$/i.test(accent)
          ? accent
          : "#ff8f45",
    ...(poster
      ? { poster: await savePoster(poster) }
      : !kept("poster") && { poster: "" }),
    ...(still
      ? { ...(await saveStill(still)), seat: "" }
      : !kept("wide") && { wide: "", screen: "", og: "", seat: "" }),
  };

  if (before) {
    await database.update(films).set(values).where(eq(films.slug, old));
    await note(me, `changed the film ${title}`);
    changed();
    return { ok: "Saved. The site shows it already." };
  }
  const base = slugOf(title) || "film";
  const taken = new Set(
    (await database.select({ slug: films.slug }).from(films)).map(({ slug }) => slug),
  );
  let slug = base;
  for (let n = 2; taken.has(slug) || slug === "new"; n++) slug = `${base}-${n}`;
  await database.insert(films).values({ ...values, slug });
  await note(me, `added the film ${title}`);
  changed();
  redirect(`/admin/films/${slug}?added=1`);
}

export async function removeFilm(_: State, data: FormData): Promise<State> {
  const me = await requireAdmin("manager");
  const slug = reader(data).text("slug");
  const database = await db();
  const [used] = await database
    .select({ id: shows.id })
    .from(shows)
    .where(eq(shows.film, slug))
    .limit(1);
  if (used)
    return {
      error: "This film has times, and maybe tickets. Hide it instead of removing it.",
    };
  const [gone] = await database
    .delete(films)
    .where(eq(films.slug, slug))
    .returning({ title: films.title });
  if (gone) await note(me, `removed the film ${gone.title}`);
  changed();
  redirect("/admin/films");
}
