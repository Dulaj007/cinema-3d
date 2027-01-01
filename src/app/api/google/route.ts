import { NextResponse, type NextRequest } from "next/server";
import { hasGoogle, safePath, startTrip } from "@/server/google";
import { allow, caller } from "@/server/limits";
import { SITE_URL } from "@/server/url";

/** Sends somebody to Google. `to` is the page they want to be on afterwards. */
export async function GET(request: NextRequest) {
  const ask = request.nextUrl.searchParams;
  const to = safePath(ask.get("to"));
  if (!hasGoogle() || !(await allow(`google:${await caller()}`, 30, 900)))
    return NextResponse.redirect(`${SITE_URL}/profile?problem=google`);
  const { url, trip } = startTrip(to, ask.get("for") === "admin");
  const answer = NextResponse.redirect(url);
  answer.cookies.set(
    "cinema3d-trip",
    Buffer.from(JSON.stringify(trip)).toString("base64url"),
    {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/api/google",
      maxAge: 900,
    },
  );
  return answer;
}
