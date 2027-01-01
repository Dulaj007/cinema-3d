import "server-only";
import { count } from "drizzle-orm";
import { db, storage } from "@/db";
import { admins } from "@/db/schema";

/** True until somebody owns the admin panel. */
export async function canSetUp() {
  const [{ n }] = await (await db()).select({ n: count() }).from(admins);
  return n === 0;
}

/** Without a key the first stranger who finds the page would own the cinema. */
export const needsSetupKey = () => process.env.NODE_ENV === "production";

/** On Vercel without a database nothing would be kept, so there is nothing to sign in to. */
export const forgetful = storage === "memory";
