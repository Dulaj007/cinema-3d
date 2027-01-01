"use server";

import { isEmail, reader, type State } from "@/admin/state";
import { and, eq, inArray, notInArray } from "drizzle-orm";
import { db } from "@/db";
import { cinemas, films, foods, halls, offers, settings, shows } from "@/db/schema";
import { links, questions, type Site } from "@/lib/site";
import { changed } from "@/server/changed";
import { readPicture, savePreview, saveSign } from "@/server/pictures";
import { note, requireAdmin } from "@/server/sessions";
import { getSite } from "@/server/site";

async function keep<Part extends keyof Site>(part: Part, value: Site[Part]) {
  await (
    await db()
  )
    .insert(settings)
    .values({ key: part, value })
    .onConflictDoUpdate({ target: settings.key, set: { value } });
  changed();
}

const wrongPicture = "This file cannot be read as a picture. Please try another one.";

/** The address of a new upload, of the picture that stays, or nothing. */
async function pictureOf(
  data: FormData,
  name: string,
  now: string,
  save: (picture: Uint8Array) => Promise<string>,
) {
  const { file, text } = reader(data);
  const sent = file(name);
  if (!sent) return text(`${name}-now`) === now ? now : "";
  const picture = await readPicture(sent);
  return picture && save(picture);
}

export async function saveName(_: State, data: FormData): Promise<State> {
  const me = await requireAdmin();
  const { text } = reader(data);
  const name = text("name", 40);
  if (!name) return { fields: { name: "The site needs a name." } };
  const now = (await getSite()).name;
  const [logo, icon] = await Promise.all([
    pictureOf(data, "logo", now.logo, (picture) => saveSign(picture, 640, 160)),
    pictureOf(data, "icon", now.icon, (picture) => saveSign(picture, 512, 512)),
  ]);
  if (logo === undefined || icon === undefined) return { error: wrongPicture };
  await keep("name", { name, line: text("line", 120), logo, icon });
  await note(me, `changed the name or the signs of the site (${name})`);
  return { ok: "Saved. The site shows it already." };
}

export async function saveSearch(_: State, data: FormData): Promise<State> {
  const me = await requireAdmin();
  const { text } = reader(data);
  const title = text("title", 90);
  const description = text("description", 300);
  if (!title) return { fields: { title: "Search engines need a title." } };
  const picture = await pictureOf(
    data,
    "picture",
    (await getSite()).search.picture,
    savePreview,
  );
  if (picture === undefined) return { error: wrongPicture };
  await keep("search", { title, description, picture });
  await note(me, "changed what search engines and shared links show");
  return { ok: "Saved. Search engines need some days to notice." };
}

export async function saveContact(_: State, data: FormData): Promise<State> {
  const me = await requireAdmin();
  const { text } = reader(data);
  const phone = text("phone", 40);
  const email = text("email", 120);
  const social = text("social", 1500);
  const fields: Record<string, string> = {};
  if (phone && phone.replace(/\D/g, "").length < 9)
    fields.phone = "This number is too short.";
  if (email && !isEmail(email)) fields.email = "This is not an email address.";
  if (links(social).length !== social.split("\n").filter((line) => line.trim()).length)
    fields.social = "Write one on each line: the name, then the address with https://";
  if (Object.keys(fields).length) return { fields };
  await keep("contact", { phone, email, hours: text("hours", 300), social });
  await note(me, "changed the contact details");
  return { ok: "Saved. The site shows it already." };
}

export async function saveHome(_: State, data: FormData): Promise<State> {
  const me = await requireAdmin();
  const { text } = reader(data);
  await keep("home", {
    notice: text("notice", 200),
    nowTitle: text("nowTitle", 60),
    nowText: text("nowText", 300),
    hallTitle: text("hallTitle", 60),
    hallText: text("hallText", 300),
    foodTitle: text("foodTitle", 60),
    foodText: text("foodText", 300),
    soonTitle: text("soonTitle", 60),
    soonText: text("soonText", 300),
    visitTitle: text("visitTitle", 60),
    visitText: text("visitText", 300),
  });
  await note(me, "changed the words of the front page");
  return { ok: "Saved. The site shows it already." };
}

export async function savePages(_: State, data: FormData): Promise<State> {
  const me = await requireAdmin();
  const { text } = reader(data);
  const asked = text("questions", 20_000);
  if (asked && !questions(asked).length)
    return {
      fields: {
        questions:
          "Write the question on one line, the answer below it, then an empty line.",
      },
    };
  await keep("pages", {
    questions: asked,
    privacy: text("privacy", 30_000),
    terms: text("terms", 30_000),
  });
  await note(me, "changed the questions, the privacy page or the terms");
  return { ok: "Saved. The site shows it already." };
}

export async function saveSales(_: State, data: FormData): Promise<State> {
  const me = await requireAdmin();
  const { text, on, number } = reader(data);
  const release = number("release") ?? -1;
  if (release < 0 || release > 1440)
    return { fields: { release: "Minutes, for example 30." } };
  await keep("sales", { counter: on("counter"), release, rules: text("rules", 500) });
  await note(me, "changed how tickets are sold");
  return { ok: "Saved. The site shows it already." };
}

export async function saveState(_: State, data: FormData): Promise<State> {
  const me = await requireAdmin();
  const sample = reader(data).on("sample");
  await keep("state", { sample });
  await note(me, sample ? "switched the samples on" : "switched the samples off");
  return {
    ok: sample ? "Samples are on." : "Samples are off. Only your own times show now.",
  };
}

/** Takes away everything that came with a new site and that nobody uses. */
export async function removeSamples(): Promise<State> {
  const me = await requireAdmin();
  const database = await db();
  await database.transaction(async (tx) => {
    await tx.delete(shows).where(eq(shows.sample, true));
    await tx.delete(foods).where(eq(foods.sample, true));
    await tx.delete(offers).where(eq(offers.sample, true));
    const used = tx.select({ film: shows.film }).from(shows);
    await tx
      .delete(films)
      .where(and(eq(films.sample, true), notInArray(films.slug, used)));
    const invented = tx
      .select({ id: cinemas.id })
      .from(cinemas)
      .where(eq(cinemas.sample, true));
    const rooms = await tx
      .select({ id: halls.id })
      .from(halls)
      .where(inArray(halls.cinema, invented));
    for (const { id } of rooms) {
      const [real] = await tx.select().from(shows).where(eq(shows.hall, id)).limit(1);
      if (!real) await tx.delete(halls).where(eq(halls.id, id));
    }
    const open = tx.select({ cinema: halls.cinema }).from(halls);
    await tx
      .delete(cinemas)
      .where(and(eq(cinemas.sample, true), notInArray(cinemas.id, open)));
    // Somebody has made the invented cinema their own.
    await tx.update(cinemas).set({ sample: false });
    await tx.update(halls).set({ sample: false });
  });
  await keep("state", { sample: false });
  await note(me, "removed the samples");
  return { ok: "The samples are gone. The site shows only what you add." };
}
