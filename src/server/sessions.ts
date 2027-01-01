import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt, lt, ne } from "drizzle-orm";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db, storage } from "@/db";
import { admins, history, sessions, type AdminRow, type Role } from "@/db/schema";
import { forgetOld } from "./orders";
import { dropOldVisits } from "./visits";

const COOKIE = "cinema3d-admin";
/** Somebody who works at the till every day stays signed in, a forgotten computer does not. */
const DAYS = 7;

export const hash = (token: string) =>
  createHash("sha256").update(token).digest("base64url");

/** "Chrome on Windows", to recognise a device in the list. */
export function device(agent: string) {
  const browser =
    /Edg|OPR|Firefox|Chrome|Safari/
      .exec(agent)?.[0]
      .replace("Edg", "Edge")
      .replace("OPR", "Opera") ?? "Browser";
  const system = /iPhone|iPad|Android|Windows|Mac OS|Linux/.exec(agent)?.[0];
  return system ? `${browser} on ${system}` : browser;
}

export async function startSession(admin: string) {
  const database = await db();
  const token = randomBytes(32).toString("base64url");
  const expires = new Date(Date.now() + DAYS * 86_400_000);
  const agent = (await headers()).get("user-agent") ?? "";
  await database.delete(sessions).where(lt(sessions.expires, new Date()));
  await Promise.all([forgetOld(), dropOldVisits()]);
  await database
    .insert(sessions)
    .values({ token: hash(token), admin, device: device(agent), expires });
  await database.update(admins).set({ seen: new Date() }).where(eq(admins.id, admin));
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    // Pages for visitors never see it.
    path: "/admin",
    expires,
  });
}

export type Admin = Omit<AdminRow, "password"> & { session: string };

/** Who is signed in on this device. */
export const currentAdmin = cache(async (): Promise<Admin | undefined> => {
  if (storage === "memory" && process.env.VERCEL) return undefined;
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return undefined;
  const [row] = await (
    await db()
  )
    .select({ admin: admins, session: sessions.token })
    .from(sessions)
    .innerJoin(admins, eq(sessions.admin, admins.id))
    .where(
      and(
        eq(sessions.token, hash(token)),
        gt(sessions.expires, new Date()),
        eq(admins.active, true),
      ),
    );
  if (!row) return undefined;
  const { password: _, ...admin } = row.admin;
  return { ...admin, session: row.session };
});

/**
 * The lock on every page and every action of the admin panel. An action can be called without
 * its page, so each of them asks here first.
 */
export async function requireAdmin(...roles: Role[]): Promise<Admin> {
  const admin = await currentAdmin();
  if (!admin) redirect("/admin/login");
  if (admin.role !== "owner" && !roles.includes(admin.role))
    redirect(admin.role === "door" ? "/admin/door" : "/admin");
  return admin;
}

export async function endSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await (await db()).delete(sessions).where(eq(sessions.token, hash(token)));
  jar.delete({ name: COOKIE, path: "/admin" });
}

/** Signs somebody out everywhere, except on the device that asks. */
export async function endOthers(admin: string, keep = "") {
  await (
    await db()
  )
    .delete(sessions)
    .where(and(eq(sessions.admin, admin), ne(sessions.token, keep)));
}

/** Writes down what was done, for everybody who shares the panel. */
export async function note(admin: Pick<Admin, "name">, what: string) {
  await (await db()).insert(history).values({ who: admin.name, what });
}
