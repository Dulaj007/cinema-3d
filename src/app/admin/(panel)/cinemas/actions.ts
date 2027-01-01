"use server";

import { and, count, eq, gte } from "drizzle-orm";
import { redirect } from "next/navigation";
import { isEmail, reader, slugOf, type State } from "@/admin/state";
import { db } from "@/db";
import { cinemas, halls, shows, type Prices } from "@/db/schema";
import { MEASURED, layoutOf, type Plan } from "@/hall/layout";
import { LIMITS, blank, readPlan } from "@/hall/plan";
import { seatNames } from "@/lib/seats";
import { changed } from "@/server/changed";
import { readPicture, savePhoto } from "@/server/pictures";
import { note, requireAdmin } from "@/server/sessions";
import { soldAhead } from "@/server/sold";

/** An address that nobody has yet: "kandy", or else "kandy-2". */
async function free(base: string, taken: (id: string) => Promise<boolean>) {
  let id = base;
  for (let n = 2; id === "new" || (await taken(id)); n++) id = `${base}-${n}`;
  return id;
}

const isLink = (text: string) => !text || /^https:\/\/\S+$/.test(text);

export async function saveCinema(_: State, data: FormData): Promise<State> {
  const me = await requireAdmin();
  const { text, list, on, number, file } = reader(data);
  const id = text("id");
  const name = text("name", 80);
  const town = text("town", 60);
  const address = text("address", 300);
  const email = text("email", 120);
  const phone = text("phone", 40);
  const position = text("position", 80);
  const [lat, lng] = position.split(/[,\s]+/).map(Number);
  const fields: Record<string, string> = {};
  if (!name) fields.name = "A cinema needs a name.";
  if (!town) fields.town = "Visitors choose their cinema by the town.";
  if (!address) fields.address = "Where is it?";
  if (email && !isEmail(email)) fields.email = "This is not an email address.";
  if (phone && phone.replace(/\D/g, "").length < 9)
    fields.phone = "This number is too short.";
  for (const key of ["whatsapp", "directions"])
    if (!isLink(text(key))) fields[key] = "Paste the whole address, with https://";
  if (position && !(Math.abs(lat) <= 90 && Math.abs(lng) <= 180))
    fields.position = "Two numbers, for example 7.0181, 80.4927.";
  if (Object.keys(fields).length) return { fields };

  const database = await db();
  const [before] = id
    ? await database.select().from(cinemas).where(eq(cinemas.id, id))
    : [];
  if (id && !before) return { error: "This cinema does not exist any more." };
  const sent = file("picture");
  const photo = sent && (await readPicture(sent));
  if (sent && !photo)
    return { error: "This file cannot be read as a picture. Please try another one." };
  const values = {
    name,
    short: text("short", 30) || name,
    town,
    address,
    region: text("region", 60),
    phone,
    email,
    whatsapp: text("whatsapp", 300),
    directions: text("directions", 500),
    lat: position ? lat : null,
    lng: position ? lng : null,
    about: text("about", 2000),
    equipment: list("equipment"),
    sort: number("sort") ?? 0,
    active: on("active"),
    picture: photo
      ? await savePhoto(photo, 1600, 1000)
      : before && text("picture-now") === before.picture
        ? before.picture
        : "",
  };
  if (before) {
    await database.update(cinemas).set(values).where(eq(cinemas.id, id));
    await note(me, `changed the cinema ${name}`);
    changed();
    return { ok: "Saved. The site shows it already." };
  }
  const made = await free(
    slugOf(name) || "cinema",
    async (wanted) =>
      (await database.select().from(cinemas).where(eq(cinemas.id, wanted))).length > 0,
  );
  await database.insert(cinemas).values({ ...values, id: made });
  await note(me, `added the cinema ${name}`);
  changed();
  redirect(`/admin/cinemas/${made}?added=1`);
}

export async function removeCinema(_: State, data: FormData): Promise<State> {
  const me = await requireAdmin();
  const id = reader(data).text("id");
  const database = await db();
  const [{ n }] = await database
    .select({ n: count() })
    .from(halls)
    .where(eq(halls.cinema, id));
  if (n)
    return {
      error: "Remove its halls first, or take the cinema off the site by hiding it.",
    };
  const [gone] = await database
    .delete(cinemas)
    .where(eq(cinemas.id, id))
    .returning({ name: cinemas.name });
  if (gone) await note(me, `removed the cinema ${gone.name}`);
  changed();
  redirect("/admin/cinemas");
}

/** A new hall is a simple one. The owner draws the rest. */
export async function addHall(_: State, data: FormData): Promise<State> {
  const me = await requireAdmin();
  const { text } = reader(data);
  const cinema = text("cinema");
  const name = text("name", 40);
  if (!name) return { fields: { name: "Hall 2, for example." } };
  const database = await db();
  const [place] = await database.select().from(cinemas).where(eq(cinemas.id, cinema));
  if (!place) return { error: "This cinema does not exist any more." };
  const id = await free(
    `${cinema}-${slugOf(name).replace(/^hall-/, "") || "hall"}`.slice(0, 50),
    async (wanted) =>
      (await database.select().from(halls).where(eq(halls.id, wanted))).length > 0,
  );
  const others = await database.select().from(halls).where(eq(halls.cinema, cinema));
  await database.insert(halls).values({
    id,
    cinema,
    name,
    plan: blank({ rows: 10, seats: 14, aisles: 1, boxes: 0 }),
    prices: others[0]?.prices ?? { adult: 800, child: 400, box: 1800 },
    sort: others.length,
    // Closed until somebody has drawn it.
    active: false,
  });
  await note(me, `added ${name} in ${place.name}`);
  redirect(`/admin/halls/${id}`);
}

export async function saveHall(_: State, data: FormData): Promise<State> {
  const me = await requireAdmin();
  const { text, number, on } = reader(data);
  const id = text("id");
  const database = await db();
  const [hall] = await database.select().from(halls).where(eq(halls.id, id));
  if (!hall) return { error: "This hall does not exist any more." };
  const name = text("name", 40);
  const prices: Prices = {
    adult: number("adult") ?? -1,
    child: number("child") ?? -1,
    box: number("box") ?? -1,
  };
  const cleaning = number("cleaning") ?? -1;
  const fields: Record<string, string> = {};
  if (!name) fields.name = "A hall needs a name.";
  for (const key of ["adult", "child", "box"] as const)
    if (prices[key] < 0 || prices[key] > 100_000) fields[key] = "Rupees, without cents.";
  if (cleaning < 0 || cleaning > 180) fields.cleaning = "Minutes, for example 20.";
  if (Object.keys(fields).length) return { fields };

  let wanted: unknown;
  try {
    wanted = JSON.parse(text("plan", 20_000));
  } catch {
    return { error: "The plan did not arrive in one piece. Please save again." };
  }
  const measured = (wanted as Plan)?.model === "measured";
  const plan =
    measured && hall.plan.model === "measured" ? MEASURED.plan : readPlan(wanted);
  if (!plan)
    return {
      error: `Every row needs a name of its own, and a hall has between 1 and ${LIMITS.seats} seats.`,
    };
  const lost = (await soldAhead(id)).filter((seat) => !layoutOf(plan).byId.has(seat));
  if (lost.length)
    return {
      error: `Somebody has a ticket for ${seatNames(lost.map((seat) => ({ id: seat })))}. Keep these seats until those films are over, or move the people first.`,
    };
  await database
    .update(halls)
    .set({
      name,
      prices,
      cleaning,
      plan,
      sort: number("sort") ?? 0,
      active: on("active"),
    })
    .where(eq(halls.id, id));
  await note(me, `changed ${name}, ${layoutOf(plan).seats.length} seats`);
  changed();
  return { ok: "Saved. The site shows it already." };
}

export async function removeHall(_: State, data: FormData): Promise<State> {
  const me = await requireAdmin();
  const id = reader(data).text("id");
  const database = await db();
  const [real] = await database
    .select({ n: count() })
    .from(shows)
    .where(and(eq(shows.hall, id), eq(shows.sample, false)));
  if (real.n) {
    const [next] = await database
      .select({ n: count() })
      .from(shows)
      .where(and(eq(shows.hall, id), gte(shows.starts, new Date())));
    return {
      error: next.n
        ? "This hall has times ahead. Remove them first."
        : "This hall has a history, and its tickets belong to that. Hide it instead.",
    };
  }
  await database.delete(shows).where(eq(shows.hall, id));
  const [gone] = await database.delete(halls).where(eq(halls.id, id)).returning();
  if (gone) await note(me, `removed ${gone.name}`);
  changed();
  redirect(gone ? `/admin/cinemas/${gone.cinema}` : "/admin/cinemas");
}
