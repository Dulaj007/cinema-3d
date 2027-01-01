import "server-only";
import { createHash } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { headers } from "next/headers";
import { db } from "@/db";
import { limits } from "@/db/schema";

/** Counts one try. False when there were more than `most` within `seconds`. */
export async function allow(key: string, most: number, seconds: number) {
  const until = new Date(Date.now() + seconds * 1000);
  const now = new Date();
  const [{ count }] = await (
    await db()
  )
    .insert(limits)
    .values({ key, count: 1, until })
    .onConflictDoUpdate({
      target: limits.key,
      set: {
        count: sql`case when ${limits.until} < ${now.toISOString()}::timestamptz then 1 else ${limits.count} + 1 end`,
        until: sql`case when ${limits.until} < ${now.toISOString()}::timestamptz then excluded.until else ${limits.until} end`,
      },
    })
    .returning({ count: limits.count });
  return count <= most;
}

export const forget = async (key: string) => {
  await (await db()).delete(limits).where(eq(limits.key, key));
};

/** The visitor behind a request, without keeping the internet address itself. */
export async function caller() {
  const from = (await headers()).get("x-forwarded-for")?.split(",")[0].trim() ?? "here";
  return createHash("sha256").update(from).digest("base64url").slice(0, 16);
}
