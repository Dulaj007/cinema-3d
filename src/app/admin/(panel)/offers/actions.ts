"use server";

import { and, eq, ne } from "drizzle-orm";
import { redirect } from "next/navigation";
import { reader, slugOf, type State } from "@/admin/state";
import { db } from "@/db";
import { offers, type OfferRow } from "@/db/schema";
import { codeOf } from "@/lib/extras";
import { isDay } from "@/lib/time";
import { changed } from "@/server/changed";
import { cinemasIn } from "@/server/extras";
import { readPicture, savePhoto } from "@/server/pictures";
import { note, requireAdmin } from "@/server/sessions";

const one = <T extends string>(value: string, all: readonly T[]) =>
  all.find((known) => known === value) ?? all[0];

export async function saveOffer(_: State, data: FormData): Promise<State> {
  const me = await requireAdmin("manager");
  const { text, number, file } = reader(data);
  const id = text("id");
  const title = text("title", 50);
  const cut = one(text("cut"), ["none", "percent", "amount"] as const);
  const value = cut === "none" ? 0 : (number("value") ?? 0);
  const code = cut === "none" ? "" : codeOf(text("code", 30));
  const state = one(text("state"), ["off", "open", "secret"] as const);
  const [first, last] = [text("first"), text("last")];
  const least = number("least") ?? 1;
  const most = number("most") ?? 0;
  const places = await cinemasIn(data);
  const fields: Record<string, string> = {};
  if (!title) fields.title = "An offer needs a title.";
  if (cut === "percent" && (value < 1 || value > 100))
    fields.value = "Between 1 and 100.";
  if (cut === "amount" && (value < 1 || value > 100_000))
    fields.value = "Rupees, without cents.";
  if (code && code.length < 4)
    fields.code = "Four letters at least, or it is too easy to guess.";
  if (state === "secret" && !code)
    fields.state = "Nobody could find this offer. It needs a code.";
  if (first && !isDay(first)) fields.first = "This is not a day.";
  if (last && !isDay(last)) fields.last = "This is not a day.";
  if (first && last && last < first) fields.last = "This is before the first day.";
  if (least < 1 || least > 8) fields.least = "Between 1 and 8. Nobody can book for more.";
  if (most < 0) fields.most = "How many orders can use it?";
  if (Object.keys(fields).length) return { fields };
  if (!places) return { error: "Choose at least one cinema." };

  const database = await db();
  const [before] = id
    ? await database.select().from(offers).where(eq(offers.id, id))
    : [];
  if (id && !before) return { error: "This offer does not exist any more." };
  if (code) {
    const [same] = await database
      .select({ title: offers.title })
      .from(offers)
      .where(and(eq(offers.code, code), ne(offers.id, id)));
    if (same) return { fields: { code: `“${same.title}” has this code already.` } };
  }
  const sent = file("picture");
  const photo = sent && (await readPicture(sent));
  if (sent && !photo)
    return { error: "This file cannot be read as a picture. Please try another one." };
  const values: Omit<OfferRow, "id"> = {
    title,
    text: text("text", 300),
    code,
    cut,
    value,
    target: one(text("target"), ["tickets", "food", "all"] as const),
    cinemas: places,
    first,
    last,
    weekdays: [0, 1, 2, 3, 4, 5, 6].filter((day) => data.has(`day-${day}`)),
    least,
    most,
    sort: number("sort") ?? 0,
    state,
    // Once somebody has worked on it, it is not a sample any more.
    sample: false,
    picture: photo
      ? await savePhoto(photo, 1600, 900)
      : before && text("picture-now") === before.picture
        ? before.picture
        : "",
  };
  if (before) {
    await database.update(offers).set(values).where(eq(offers.id, id));
    await note(me, `changed the offer ${title}`);
    changed();
    return { ok: "Saved. The site shows it already." };
  }
  const base = slugOf(title) || "offer";
  // Orders remember the id of their offer, so an id is never used a second time.
  const made = `${base}-${Date.now().toString(36)}`;
  await database.insert(offers).values({ ...values, id: made });
  await note(me, `added the offer ${title}`);
  changed();
  redirect("/admin/offers");
}

export async function removeOffer(_: State, data: FormData): Promise<State> {
  const me = await requireAdmin("manager");
  const [gone] = await (
    await db()
  )
    .delete(offers)
    .where(eq(offers.id, reader(data).text("id")))
    .returning({ title: offers.title });
  if (gone) await note(me, `removed the offer ${gone.title}`);
  changed();
  redirect("/admin/offers");
}
