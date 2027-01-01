import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { SITE_URL } from "./url";

/**
 * "Continue with Google". The visitor signs in on Google's page and comes back with a code, and
 * our server exchanges it for the name and the email address. Nothing of Google runs on our pages.
 * https://developers.google.com/identity/openid-connect/openid-connect
 */
const env = () => ({
  client: process.env.GOOGLE_CLIENT_ID?.trim() ?? "",
  secret: process.env.GOOGLE_CLIENT_SECRET?.trim() ?? "",
  /** Another address than Google's, for tests. */
  stand: process.env.GOOGLE_STAND_IN?.trim() ?? "",
});

export const hasGoogle = () => {
  const { client, secret } = env();
  return Boolean(client && secret);
};

const BACK = `${SITE_URL}/api/google/back`;
const random = () => randomBytes(24).toString("base64url");

/** What has to survive the way to Google and back. It waits in a cookie that only we can read. */
export interface Trip {
  state: string;
  nonce: string;
  verifier: string;
  /** Page to go back to. */
  to: string;
  admin: boolean;
}

/** A page of this site, and never another one: the address comes from outside. */
export const safePath = (text: string | null | undefined, other = "/profile") =>
  text && /^\/(?![/\\])[\w\-./?=&%]*$/.test(text) ? text : other;

/** Address of Google's page, and what to remember until the visitor is back. */
export function startTrip(to: string, admin: boolean): { url: string; trip: Trip } {
  const { client, stand } = env();
  const trip = { state: random(), nonce: random(), verifier: random(), to, admin };
  const url = new URL(
    stand ? `${stand}/auth` : "https://accounts.google.com/o/oauth2/v2/auth",
  );
  url.search = new URLSearchParams({
    client_id: client,
    redirect_uri: BACK,
    response_type: "code",
    scope: "openid email profile",
    state: trip.state,
    nonce: trip.nonce,
    code_challenge: createHash("sha256").update(trip.verifier).digest("base64url"),
    code_challenge_method: "S256",
    prompt: "select_account",
  }).toString();
  return { url: url.href, trip };
}

export interface Account {
  id: string;
  email: string;
  name: string;
  picture: string;
}

/** Who came back from Google. Undefined when something does not fit. */
export async function endTrip(code: string, trip: Trip): Promise<Account | undefined> {
  const { client, secret, stand } = env();
  const answer = await fetch(
    stand ? `${stand}/token` : "https://oauth2.googleapis.com/token",
    {
      method: "POST",
      signal: AbortSignal.timeout(8000),
      body: new URLSearchParams({
        code,
        client_id: client,
        client_secret: secret,
        redirect_uri: BACK,
        grant_type: "authorization_code",
        code_verifier: trip.verifier,
      }),
    },
  );
  if (!answer.ok) {
    console.error("Google:", answer.status, await answer.text());
    return undefined;
  }
  const { id_token: token } = (await answer.json()) as { id_token?: string };
  // It comes straight from Google over a safe connection, so Google asks for no more than this.
  const [, body = ""] = String(token).split(".");
  const facts = JSON.parse(Buffer.from(body, "base64url").toString() || "{}");
  const issuers = stand
    ? [stand]
    : ["https://accounts.google.com", "accounts.google.com"];
  if (
    !issuers.includes(facts.iss) ||
    facts.aud !== client ||
    facts.nonce !== trip.nonce ||
    !(facts.exp * 1000 > Date.now()) ||
    !facts.sub ||
    !facts.email ||
    facts.email_verified !== true
  )
    return undefined;
  const text = (value: unknown, most = 200) => String(value ?? "").slice(0, most);
  const email = text(facts.email).toLowerCase();
  return {
    id: text(facts.sub),
    email,
    name: text(facts.name, 80) || email.split("@")[0],
    picture: /^https:\/\/lh3\.googleusercontent\.com\//.test(facts.picture)
      ? text(facts.picture, 500)
      : "",
  };
}
