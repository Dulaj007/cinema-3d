"use server";

import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { one, reader, slugOf, type State } from "@/admin/state";
import { db } from "@/db";
import { foods } from "@/db/schema";
import { SERVING } from "@/lib/site";
import { changed } from "@/server/changed";
import { cinemasIn } from "@/server/extras";
import { readPicture, savePhoto } from "@/server/pictures";
import { note, requireAdmin } from "@/server/sessions";
import { keep } from "@/server/site";

/** Whether there is food at all, what it is called, and what visitors read about it. */
export async function saveServing(_: State, data: FormData): Promise<State> {
  const me = await requireAdmin("manager");
  const { text, on } = reader(data);
  const name = text("name", 30);
  if (!name) return { fields: { name: "For example: Snacks & drinks." } };
  const sells = on("on");
  await keep("food", {
    on: sells,
    name,
    way: one(text("way"), Object.keys(SERVING) as (keyof typeof SERVING)[]),
    title: text("title", 60),
    text: text("text", 200),
  });
  await note(me, sells ? `changed how ${name} are sold` : `switched ${name} off`);
  return {
    ok: sells
      ? "Saved. The site shows it already."
      : "Switched off. The site does not talk about it any more.",
  };
}

const wrongPicture = "This file cannot be read as a picture. Please try another one.";

export async function saveFood(_: State, data: FormData): Promise<State> {
  const me = await requireAdmin("manager");
  const { text, number, on, file } = reader(data);
  const id = text("id");
  const name = text("name", 60);
  const price = number("price") ?? -1;
  const where = await cinemasIn(data);
  const fields: Record<string, string> = {};
  if (!name) fields.name = "What is it?";
  if (price < 0 || price > 100_000) fields.price = "Rupees, without cents.";
  if (Object.keys(fields).length) return { fields };
  if (!where) return { error: "Choose at least one cinema." };
  const database = await db();
  const [before] = id ? await database.select().from(foods).where(eq(foods.id, id)) : [];
  if (id && !before) return { error: "It is not on the menu any more." };
  const sent = file("picture");
  const photo = sent && (await readPicture(sent));
  if (sent && !photo) return { error: wrongPicture };
  const values = {
    name,
    price,
    text: text("text", 200),
    kind: text("kind", 30),
    cinemas: where,
    sort: number("sort") ?? 0,
    active: on("active"),
    asked: on("asked"),
    // Once somebody has worked on it, it is not a sample any more.
    sample: false,
    picture: photo
      ? await savePhoto(photo, 900, 900)
      : before && text("picture-now") === before.picture
        ? before.picture
        : "",
  };
  if (before) {
    await database.update(foods).set(values).where(eq(foods.id, id));
    await note(me, `changed ${name} on the menu`);
    changed();
    return { ok: "Saved. The site shows it already." };
  }
  const base = slugOf(name) || "food";
  const taken = new Set(
    (await database.select({ id: foods.id }).from(foods)).map((food) => food.id),
  );
  let made = base;
  for (let n = 2; made === "new" || taken.has(made); n++) made = `${base}-${n}`;
  await database.insert(foods).values({ ...values, id: made });
  await note(me, `put ${name} on the menu`);
  changed();
  redirect("/admin/food");
}

/** Sold out for today, or back again, with one tap. */
export async function switchFood(_: State, data: FormData): Promise<State> {
  const me = await requireAdmin("manager");
  const { text } = reader(data);
  const active = text("to") === "on";
  const [food] = await (
    await db()
  )
    .update(foods)
    .set({ active })
    .where(eq(foods.id, text("id")))
    .returning({ name: foods.name });
  if (!food) return { error: "It is not on the menu any more." };
  await note(me, active ? `has ${food.name} again` : `is out of ${food.name}`);
  changed();
  return { ok: active ? "It can be ordered again." : "Nobody can order it now." };
}

export async function removeFood(_: State, data: FormData): Promise<State> {
  const me = await requireAdmin("manager");
  const [gone] = await (
    await db()
  )
    .delete(foods)
    .where(eq(foods.id, reader(data).text("id")))
    .returning({ name: foods.name });
  if (gone) await note(me, `took ${gone.name} off the menu`);
  changed();
  redirect("/admin/food");
}
