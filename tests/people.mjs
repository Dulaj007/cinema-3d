// A visitor with a profile in a real Chrome. Google is played by a small server in this file.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createServer } from "node:http";
import { after, before, describe, it } from "node:test";
import { computer, patience, phone, soon, start, watch } from "./site.mjs";

const PORT = Number(process.env.PEOPLE_PORT ?? 4176);
const GOOGLE = `http://localhost:${PORT + 100}`;
let site;
let browser;
let stop;
let google;
/** What "Google" says about the visitor. Tests change it. */
let account;

const base64 = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");

before(async () => {
  const trips = new Map();
  google = createServer(async (request, response) => {
    const url = new URL(request.url, GOOGLE);
    const ask = url.searchParams;
    if (url.pathname === "/auth") {
      const back = new URL(ask.get("redirect_uri"));
      back.searchParams.set("state", ask.get("state"));
      if (account) {
        const code = `code-${trips.size}`;
        trips.set(code, ask);
        back.searchParams.set("code", code);
      } else back.searchParams.set("error", "access_denied");
      return response.writeHead(302, { location: back.href }).end();
    }
    let text = "";
    for await (const part of request) text += part;
    const sent = new URLSearchParams(text);
    const trip = trips.get(sent.get("code"));
    trips.delete(sent.get("code"));
    const fits =
      trip &&
      sent.get("client_secret") === "secret" &&
      createHash("sha256").update(sent.get("code_verifier")).digest("base64url") ===
        trip.get("code_challenge");
    if (!fits) return response.writeHead(400).end("{}");
    const facts = {
      iss: GOOGLE,
      aud: "client",
      nonce: trip.get("nonce"),
      exp: Date.now() / 1000 + 600,
      email_verified: true,
      ...account,
    };
    response
      .writeHead(200, { "content-type": "application/json" })
      .end(JSON.stringify({ id_token: `${base64({})}.${base64(facts)}.x` }));
  }).listen(PORT + 100);
  ({ site, browser, stop } = await start(
    PORT,
    {
      GOOGLE_CLIENT_ID: "client",
      GOOGLE_CLIENT_SECRET: "secret",
      GOOGLE_STAND_IN: GOOGLE,
      ADMIN_SETUP_KEY: "key",
    },
    { flat: true },
  ));
});
after(async () => {
  await stop?.();
  google?.close();
});

const press = (on, name) => on.getByRole("button", { name, exact: true }).click();
const title = (on, name) => on.getByRole("heading", { name, exact: true }).waitFor();
async function visitor(path, device = phone) {
  const page = await (await browser.newContext(device)).newPage();
  page.setDefaultTimeout(patience);
  page.on("dialog", (dialog) => dialog.accept());
  const wrong = watch(page);
  await page.goto(site + path);
  return {
    page,
    async leave() {
      assert.deepEqual(wrong, []);
      await page.context().close();
    },
  };
}
const nimal = { sub: "1", email: "Nimal@Example.com", name: "Nimal Perera" };

describe("a profile", { timeout: 300_000 }, () => {
  it("works on the phone without an account", async () => {
    const { page, leave } = await visitor("/movies/shrek-5");
    await press(page, "Save Shrek 5 for later");
    await page.getByRole("link", { name: "Profile", exact: true }).last().click();
    await title(page, "Your profile.");
    await page.getByRole("link", { name: /Shrek 5/ }).waitFor();
    await page.reload();
    await page.getByRole("link", { name: /Shrek 5/ }).waitFor();
    await press(page, "Save Shrek 5 for later");
    await page.getByText("Tap the bookmark on a film").waitFor();
    await leave();
  });

  it("takes over what was on the phone, and is on the next phone too", async () => {
    account = nimal;
    const first = await visitor("/movies/shrek-5");
    const { page } = first;
    await press(page, "Save Shrek 5 for later");
    await page.goto(`${site}/schedule`);
    await press(page, soon.name);
    await page.locator('main a[href^="/book/"]').first().click();
    await press(page, "Continue");
    await page.getByLabel("Name").fill("Nimal");
    await page.getByLabel("Mobile number").fill("071 234 5678");
    await page.getByText("At the counter", { exact: true }).click();
    await press(page, "Reserve my seats");
    await title(page, "Your seats are kept.");
    const order = new URL(page.url()).pathname;
    // Pages that were built without the keys of this test do not know about Google yet.
    await page.reload();
    await page.getByRole("link", { name: "Continue with Google" }).click();
    await page.waitForURL(`**${order}`);
    await page
      .getByRole("link", { name: "Continue with Google" })
      .waitFor({ state: "detached" });
    await page.goto(`${site}/profile`);
    await title(page, "Hello, Nimal.");
    await page.getByText("nimal@example.com").waitFor();

    // The profile page is one of those, so this goes where its button leads.
    const second = await visitor("/api/google?to=/profile", computer);
    await title(second.page, "Hello, Nimal.");
    await title(second.page, "Coming up");
    await second.page.getByRole("link", { name: /Shrek 5/ }).waitFor();
    // Taken away here, gone there.
    await Promise.all([
      second.page.waitForResponse((answer) => answer.request().method() === "POST"),
      press(second.page, "Save Shrek 5 for later"),
    ]);
    await second.page.getByText("Tap the bookmark on a film").waitFor();
    await page.reload();
    await page.getByText("Tap the bookmark on a film").waitFor();

    // The next booking knows who it is, and goes straight into the profile.
    await second.page.goto(`${site}/schedule`);
    await press(second.page, soon.name);
    await second.page.locator('main a[href^="/book/"]').nth(1).click();
    await press(second.page, "Continue");
    assert.equal(await second.page.getByLabel("Name").inputValue(), "Nimal Perera");
    assert.equal(
      await second.page.getByLabel("Mobile number").inputValue(),
      "+94712345678",
    );
    await second.page.getByText("At the counter", { exact: true }).click();
    await press(second.page, "Reserve my seats");
    await title(second.page, "Your seats are kept.");
    await page.reload();
    await page.locator('a[href^="/order/"]').nth(1).waitFor();
    assert.equal(await page.locator('a[href^="/order/"]').count(), 2);

    await second.page.goto(`${site}/profile`);
    await press(second.page, "Sign out");
    await title(second.page, "Your profile.");
    assert.equal(await second.page.locator('a[href^="/order/"]').count(), 0);
    await second.leave();

    await press(page, "Delete my profile");
    await title(page, "Your profile.");
    assert.equal(
      await page.locator('a[href^="/order/"]').count(),
      2,
      "the tickets stay on the phone",
    );
    await first.leave();
  });

  it("is only for the one who came from Google", async () => {
    const page = await (await browser.newContext(phone)).newPage();
    const ends = async (path) => {
      await page.goto(site + path);
      return new URL(page.url()).pathname + new URL(page.url()).search;
    };
    account = undefined;
    assert.equal(await ends("/api/google?to=/schedule"), "/schedule", "no is an answer");
    for (const wrong of [
      { email_verified: false },
      { aud: "another" },
      { iss: "https://evil.example" },
      { nonce: "old" },
      { exp: 1 },
    ]) {
      account = { ...nimal, ...wrong };
      assert.equal(await ends("/api/google"), "/profile?problem=google");
    }
    account = nimal;
    assert.equal(
      await ends("/api/google/back?code=x&state=y"),
      "/profile?problem=google",
      "nobody can be signed in by a link",
    );
    for (const away of ["//evil.example", "https://evil.example", "/\\evil.example"])
      assert.equal(await ends(`/api/google?to=${encodeURIComponent(away)}`), "/profile");
    await page.context().close();
  });

  it("opens the panel for admins, and for nobody else", async () => {
    const { page, leave } = await visitor("/admin/setup", computer);
    for (const [label, value] of Object.entries({
      "Your name": "Kumari Perera",
      Email: "kumari@example.com",
      "Setup key": "key",
      Password: "tea-train-mist",
    }))
      await page.getByLabel(label, { exact: true }).fill(value);
    await press(page, "Open the panel");
    await title(page, "Hello, Kumari");
    await page.goto(`${site}/admin/people`);
    await page.getByText("1 person has a profile.", { exact: false }).waitFor();
    await page.getByText("nimal@example.com").waitFor();
    await leave();

    const other = await visitor("/admin/login");
    account = nimal;
    await other.page.getByRole("link", { name: "Continue with Google" }).click();
    await other.page.getByText("No admin has this email address.").waitFor();
    account = { sub: "2", email: "kumari@example.com", name: "Kumari" };
    await other.page.getByRole("link", { name: "Continue with Google" }).click();
    await title(other.page, "Hello, Kumari");
    await other.leave();
  });
});
