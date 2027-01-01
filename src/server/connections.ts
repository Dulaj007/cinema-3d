import "server-only";
import { storage } from "@/db";
import { hasGoogle } from "./google";
import { canMail } from "./mail";
import { payhere } from "./payhere";
import { SITE_URL } from "./url";

/** Everything outside of this program, and whether it is connected. Never shows a secret. */
export const connections = () => [
  {
    name: "Database",
    on: storage === "postgres",
    state: storage === "postgres" ? "Connected" : "Files on this computer",
    text: "Films, times, orders and everything else. Use a real one as soon as the site is public, and switch on its backups.",
    keys: ["DATABASE_URL"],
    steps: "On Vercel: Storage, create a Postgres (Neon), connect it to the project.",
  },
  {
    name: "Address of the site",
    on: !SITE_URL.includes("localhost"),
    state: SITE_URL,
    text: "Used in search results, chats and for the way back from a payment.",
    keys: ["NEXT_PUBLIC_SITE_URL"],
    steps: "On Vercel it is known already. Set it when you use your own domain.",
  },
  {
    name: "PayHere, cards and wallets",
    on: payhere() === "live",
    state: { live: "Connected", sandbox: "Test system", none: "Not connected" }[
      payhere() ?? "none"
    ],
    text: "Visa, Mastercard, Amex, eZ Cash, mCash, Genie and more. Visitors pay on the page of PayHere, so no card number ever gets here. Without it, seats are reserved and paid at the counter.",
    keys: ["PAYHERE_MERCHANT_ID", "PAYHERE_MERCHANT_SECRET", "PAYHERE_SANDBOX"],
    steps:
      "Open a merchant account on payhere.lk. There: Integrations, Add Domain, enter the domain of this site, and copy the merchant ID and the secret of that domain. Approving it takes up to a day. To try it first, use an account of sandbox.payhere.lk and set PAYHERE_SANDBOX to true.",
  },
  {
    name: "Google, sign in",
    on: hasGoogle(),
    state: hasGoogle() ? "Connected" : "Not connected",
    text: "Visitors get a profile that is on all their phones, and admins can sign in without a password. Booking works without an account too.",
    keys: ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"],
    steps: `Free: open console.cloud.google.com, make a project, then Google Auth Platform, Clients, Create client, Web application. Authorized redirect URI: ${SITE_URL}/api/google/back. Publish the app there, so that everybody can use it.`,
  },
  {
    name: "Resend, emails",
    on: canMail(),
    state: canMail() ? "Connected" : "Not connected",
    text: "Sends the ticket by email, and tells people when a show moves or is cancelled. Without it the ticket is on the phone only.",
    keys: ["RESEND_API_KEY", "MAIL_FROM"],
    steps:
      "Make an account on resend.com, add your domain there and create a key. MAIL_FROM is the sender, for example: Cinema 3D <tickets@your-domain.lk>",
  },
  {
    name: "TMDB, film facts and posters",
    on: Boolean(process.env.TMDB_TOKEN),
    state: process.env.TMDB_TOKEN ? "Connected" : "Not connected",
    text: "Fills in a film with its poster, still and trailer from a link or a name. Without it the facts come from Wikidata, and pictures are uploaded by hand.",
    keys: ["TMDB_TOKEN"],
    steps:
      "Make an account on themoviedb.org, open Settings, API, and copy the key or the token. It is free for private use. A cinema that sells tickets needs a written agreement with TMDB first.",
  },
];
