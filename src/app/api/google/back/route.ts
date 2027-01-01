import { timingSafeEqual } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/db";
import { admins } from "@/db/schema";
import { endTrip, type Trip } from "@/server/google";
import { startPerson } from "@/server/people";
import { startSession } from "@/server/sessions";
import { SITE_URL } from "@/server/url";

const same = (a: string, b: string) =>
  a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

/** Google sends the visitor back to here. */
export async function GET(request: NextRequest) {
  const ask = request.nextUrl.searchParams;
  let trip: Trip | undefined;
  try {
    const kept = request.cookies.get("cinema3d-trip")?.value ?? "";
    trip = JSON.parse(Buffer.from(kept, "base64url").toString());
  } catch {}
  const go = (path: string) => {
    const answer = NextResponse.redirect(SITE_URL + path);
    answer.cookies.delete({ name: "cinema3d-trip", path: "/api/google" });
    return answer;
  };
  const wrong = () =>
    go(trip?.admin ? "/admin/login?problem=google" : "/profile?problem=google");
  const code = ask.get("code");
  // Without the state, somebody could sign others in to an account that is not theirs.
  if (!trip?.state || !same(ask.get("state") ?? "", trip.state)) return wrong();
  // Somebody has changed their mind on Google's page.
  if (!code) return go(trip.admin ? "/admin/login" : trip.to);
  const account = await endTrip(code, trip).catch((error) => {
    console.error("Google:", error);
    return undefined;
  });
  if (!account) return wrong();
  if (trip.admin) {
    const [admin] = await (
      await db()
    )
      .select()
      .from(admins)
      .where(and(eq(admins.email, account.email), eq(admins.active, true)));
    if (!admin) return go("/admin/login?problem=stranger");
    await startSession(admin.id);
    return go(admin.role === "door" ? "/admin/door" : "/admin");
  }
  await startPerson(account);
  return go(trip.to);
}
