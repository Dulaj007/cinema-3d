"use server";

import { randomUUID, timingSafeEqual } from "node:crypto";
import { and, eq, ne } from "drizzle-orm";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { isEmail, reader, type State } from "@/admin/state";
import { db } from "@/db";
import { admins, type Role } from "@/db/schema";
import { allow, caller, forget } from "@/server/limits";
import { checkPassword, hashPassword, weakPassword } from "@/server/passwords";
import {
  endOthers,
  endSession,
  note,
  requireAdmin,
  startSession,
} from "@/server/sessions";
import { canSetUp, needsSetupKey } from "@/server/setup";

const ROLES: Role[] = ["owner", "manager", "door"];

export async function signIn(_: State, data: FormData): Promise<State> {
  const { text } = reader(data);
  const email = text("email").toLowerCase();
  const password = String(data.get("password") ?? "").slice(0, 200);
  if (!email || !password) return { error: "Please enter your email and password." };
  const from = await caller();
  const keys = [`login:${email}`, `login-from:${from}`];
  const free = await Promise.all([allow(keys[0], 8, 900), allow(keys[1], 30, 900)]);
  if (free.includes(false))
    return { error: "Too many tries. Please wait a quarter of an hour." };
  const [admin] = await (await db()).select().from(admins).where(eq(admins.email, email));
  if (!(await checkPassword(password, admin?.password)) || !admin?.active)
    return { error: "Email or password is wrong." };
  await forget(keys[0]);
  await startSession(admin.id);
  redirect(admin.role === "door" ? "/admin/door" : "/admin");
}

export async function signOut(): Promise<State> {
  await endSession();
  redirect("/admin/login");
}

/** The first owner. Works once, and only for somebody who knows the setup key. */
export async function setUp(_: State, data: FormData): Promise<State> {
  const { text } = reader(data);
  if (!(await allow(`setup:${await caller()}`, 10, 900)))
    return { error: "Too many tries. Please wait a quarter of an hour." };
  if (!(await canSetUp())) return { error: "There is an owner already." };
  if (needsSetupKey()) {
    const wanted = Buffer.from(process.env.ADMIN_SETUP_KEY ?? "");
    const given = Buffer.from(text("key"));
    if (
      !wanted.length ||
      wanted.length !== given.length ||
      !timingSafeEqual(wanted, given)
    )
      return { fields: { key: "This is not the setup key." } };
  }
  const checked = person(data);
  if (checked.fields) return { fields: checked.fields };
  const id = randomUUID();
  await (await db()).insert(admins).values({
    id,
    email: checked.email,
    name: checked.name,
    role: "owner",
    password: await hashPassword(checked.password),
  });
  await note(checked, "created the first owner");
  await startSession(id);
  redirect("/admin");
}

function person(data: FormData, password = true) {
  const { text } = reader(data);
  const [name, email] = [text("name", 80), text("email", 200).toLowerCase()];
  const secret = String(data.get("password") ?? "");
  const weak = password || secret ? weakPassword(secret) : undefined;
  const fields = {
    ...(name.length < 2 && { name: "Please enter a name." }),
    ...(!isEmail(email) && { email: "Please enter an email address." }),
    ...(weak && { password: weak }),
  };
  return {
    name,
    email,
    password: secret,
    fields: Object.keys(fields).length ? (fields as Record<string, string>) : undefined,
  };
}

/** Adds an admin, or changes one. */
export async function saveAdmin(_: State, data: FormData): Promise<State> {
  const me = await requireAdmin();
  const { text, on } = reader(data);
  const id = text("id");
  const role = ROLES.find((name) => name === text("role"));
  const checked = person(data, !id);
  if (!role) return { error: "Please choose a role." };
  if (checked.fields) return { fields: checked.fields };
  const database = await db();
  const [twin] = await database
    .select({ id: admins.id })
    .from(admins)
    .where(and(eq(admins.email, checked.email), ne(admins.id, id)));
  if (twin) return { fields: { email: "Somebody else has this email already." } };
  const values = {
    name: checked.name,
    email: checked.email,
    role,
    ...(checked.password && { password: await hashPassword(checked.password) }),
  };
  if (!id) {
    await database.insert(admins).values({ ...values, id: randomUUID() });
    await note(me, `added ${checked.name} as ${role}`);
    refresh();
    return { ok: `${checked.name} can sign in now.` };
  }
  const active = on("active");
  if (id === me.id && (!active || role !== "owner"))
    return { error: "You cannot take your own rights away. Ask another owner." };
  await database
    .update(admins)
    .set({ ...values, active })
    .where(eq(admins.id, id));
  // A new password or fewer rights count at once, on every device.
  if (id !== me.id) await endOthers(id);
  await note(me, `changed ${checked.name} (${role}${active ? "" : ", locked"})`);
  refresh();
  return { ok: "Saved." };
}

export async function removeAdmin(_: State, data: FormData): Promise<State> {
  const me = await requireAdmin();
  const id = reader(data).text("id");
  if (id === me.id) return { error: "You cannot remove yourself." };
  const [gone] = await (
    await db()
  )
    .delete(admins)
    .where(eq(admins.id, id))
    .returning({ name: admins.name });
  if (gone) await note(me, `removed ${gone.name}`);
  refresh();
  return { ok: "Removed." };
}

export async function changePassword(_: State, data: FormData): Promise<State> {
  const me = await requireAdmin("manager", "door");
  const database = await db();
  if (!(await allow(`password:${me.id}`, 8, 900)))
    return { error: "Too many tries. Please wait a quarter of an hour." };
  const [{ password }] = await database
    .select({ password: admins.password })
    .from(admins)
    .where(eq(admins.id, me.id));
  if (!(await checkPassword(String(data.get("old") ?? ""), password)))
    return { fields: { old: "This is not your password." } };
  const fresh = String(data.get("password") ?? "");
  const weak = weakPassword(fresh);
  if (weak) return { fields: { password: weak } };
  await database
    .update(admins)
    .set({ password: await hashPassword(fresh) })
    .where(eq(admins.id, me.id));
  await endOthers(me.id, me.session);
  await note(me, "changed the own password");
  return { ok: "Your password is changed. Other devices are signed out." };
}

export async function signOutOthers(): Promise<State> {
  const me = await requireAdmin("manager", "door");
  await endOthers(me.id, me.session);
  refresh();
  return { ok: "All other devices are signed out." };
}
