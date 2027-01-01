// The admin panel in a real Chrome: from an empty database to a cinema that sells.
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import sharp from "sharp";
import { computer, phone, start, watch } from "./site.mjs";

const KEY = "three-random-words";
const owner = {
  name: "Kumari Perera",
  email: "kumari@example.com",
  password: "tea-train-mist",
};
let site;
let browser;
let stop;
/** The owner, signed in on a computer. */
let page;
let problems;

before(async () => {
  ({ site, browser, stop } = await start(Number(process.env.ADMIN_PORT ?? 4174), {
    ADMIN_SETUP_KEY: KEY,
  }));
  page = await (await browser.newContext(computer)).newPage();
  page.setDefaultTimeout(15_000);
  page.on("dialog", (dialog) => dialog.accept());
  problems = watch(page);
});
after(() => stop?.());

const fill = async (on, values) => {
  for (const [label, value] of Object.entries(values))
    await on.getByLabel(label, { exact: true }).fill(value);
};
const press = (on, name) => on.getByRole("button", { name, exact: true }).click();
const says = (on, text) =>
  on.locator('[role="status"]', { hasText: text }).last().waitFor();

const colour = (width, height, background) =>
  sharp({ create: { width, height, channels: 3, background } })
    .png()
    .toBuffer();
const upload = async (label, width, height, background) => {
  await page.getByLabel(label, { exact: true }).setInputFiles({
    name: "picture.png",
    mimeType: "image/png",
    buffer: await colour(width, height, background),
  });
  // The browser makes it smaller first, then shows it.
  await page.getByRole("button", { name: `Take away: ${label}` }).waitFor();
};

describe("the admin panel", { timeout: 300_000 }, () => {
  it("belongs to the one who has the setup key, and only once", async () => {
    await page.goto(`${site}/admin`);
    await page.waitForURL("**/admin/setup");
    const form = { "Your name": owner.name, Email: owner.email };
    await fill(page, { ...form, "Setup key": "wrong", Password: owner.password });
    await press(page, "Open the panel");
    await page.getByText("This is not the setup key.").waitFor();
    assert.equal(await page.getByLabel("Email").inputValue(), owner.email, "text stays");
    await fill(page, { "Setup key": KEY, Password: "short" });
    await press(page, "Open the panel");
    await page.getByText("Use at least 10 characters.").waitFor();
    await fill(page, { Password: owner.password });
    await press(page, "Open the panel");
    await page.getByRole("heading", { name: "Hello, Kumari" }).waitFor();

    const stranger = await (await browser.newContext(phone)).newPage();
    await stranger.goto(`${site}/admin/setup`);
    await stranger.waitForURL("**/admin/login");
    await fill(stranger, { Email: owner.email, Password: "not-the-password" });
    await press(stranger, "Sign in");
    await says(stranger, "Email or password is wrong.");
    await stranger.context().close();
  });

  it("gives everybody the rights of their role", async () => {
    await page.goto(`${site}/admin/admins`);
    const add = page.locator("form").last();
    await fill(add, {
      Name: "Nimal",
      Email: "Nimal@Example.com",
      "First password": "door-door-door",
    });
    await add.getByLabel("Role").selectOption("door");
    await press(add, "Add");
    await says(page, "Nimal can sign in now.");

    const nimal = await (await browser.newContext(phone)).newPage();
    nimal.setDefaultTimeout(15_000);
    await nimal.goto(`${site}/admin/login`);
    await fill(nimal, { Email: "nimal@example.com", Password: "door-door-door" });
    await press(nimal, "Sign in");
    await nimal.waitForURL(/\/admin\/(door|account)/);
    for (const path of ["/admin/admins", "/admin/connections"]) {
      await nimal.goto(site + path);
      assert.ok(!nimal.url().endsWith(path), `${path} is closed for the door`);
    }

    // Locked means locked at once, also where somebody is signed in already.
    const row = page.locator("details", { hasText: "nimal@example.com" });
    await row.locator("summary").click();
    await row.getByLabel("May sign in").uncheck();
    await press(row, "Save");
    await says(page, "Saved.");
    await nimal.goto(`${site}/admin/account`);
    await nimal.waitForURL("**/admin/login");
    await nimal.context().close();
  });

  it("changes a password and asks for the old one", async () => {
    await page.goto(`${site}/admin/account`);
    await fill(page, { "Current password": "wrong", "New password": "rain-on-the-roof" });
    await press(page, "Change");
    await page.getByText("This is not your password.").waitFor();
    await fill(page, { "Current password": owner.password });
    await press(page, "Change");
    await says(page, "Your password is changed.");
    owner.password = "rain-on-the-roof";
    await press(page, "Sign out");
    await page.waitForURL("**/admin/login");
    await fill(page, { Email: owner.email, Password: owner.password });
    await press(page, "Sign in");
    await page.getByRole("heading", { name: "Hello, Kumari" }).waitFor();
  });

  it("adds a film that the site shows right away", async () => {
    await page.goto(`${site}/admin/films/new`);
    await press(page, "Add the film");
    await page.getByText("A film needs a name.").waitFor();
    await fill(page, {
      Name: "Rain on the Line",
      "One line about it": "The last train is late.",
      Story: "A signalman waits for a train that left in 1974.",
      Genres: "Mystery, Drama, Mystery",
      "Length in minutes": "104",
      "Trailer on YouTube": "https://vimeo.com/1",
    });
    await page.getByLabel("Coming soon, day not known yet").check();
    await upload("Poster", 720, 1080, "#8a3b12");
    await upload("Still", 1920, 1080, "#8a3b12");
    await press(page, "Add the film");
    await page.getByText("This is not the address of a YouTube video.").waitFor();
    await fill(page, { "Trailer on YouTube": "https://youtu.be/abcdefghijk" });
    await press(page, "Add the film");
    await page.waitForURL("**/admin/films/rain-on-the-line?added=1");

    const visitor = await (await browser.newContext(phone)).newPage();
    const wrong = watch(visitor);
    await visitor.goto(`${site}/movies/rain-on-the-line`);
    await visitor.getByRole("heading", { name: "Rain on the Line", level: 1 }).waitFor();
    await visitor.getByText("Coming soon").first().waitFor();
    await visitor.goto(`${site}/movies`);
    await visitor
      .getByRole("link", { name: /Rain on the Line/ })
      .first()
      .waitFor();

    // Hidden films are gone for visitors, but stay in the panel.
    await page.getByLabel("Visible").uncheck();
    await press(page, "Save");
    await says(page, "Saved.");
    assert.deepEqual(wrong, []);
    const answer = await visitor.goto(`${site}/movies/rain-on-the-line`);
    assert.equal(answer.status(), 404);
    await visitor.context().close();

    await press(page, "Remove this film");
    await page.waitForURL("**/admin/films");
    assert.equal(await page.getByText("Rain on the Line").count(), 0);
  });

  it("gives the site another name, icon and words", async () => {
    await page.goto(`${site}/admin/site`);
    await fill(page, { Name: "Regal Kandy" });
    await upload("Icon", 300, 300, "#2244aa");
    await press(page, "Save");
    await says(page, "Saved.");
    await page.getByRole("link", { name: "Search and sharing" }).click();
    await fill(page, { Title: "Regal Kandy: films and times" });
    await press(page, "Save");
    await says(page, "Saved.");
    await page.getByRole("link", { name: "Contact" }).click();
    await fill(page, { Email: "not an address", "Social networks": "Facebook" });
    await press(page, "Save");
    await page.getByText("This is not an email address.").waitFor();
    await page.getByText("Write one on each line").waitFor();
    await page.getByRole("link", { name: "Front page" }).click();
    await fill(page, { "Message on top": "Closed on Vesak Poya Day." });
    await press(page, "Save");
    await says(page, "Saved.");

    const visitor = await (await browser.newContext(computer)).newPage();
    await visitor.goto(site);
    assert.equal(await visitor.title(), "Regal Kandy: films and times");
    await visitor.getByText("Closed on Vesak Poya Day.").waitFor();
    await visitor
      .getByRole("link", { name: /Regal Kandy/ })
      .first()
      .waitFor();
    const icons = await visitor
      .locator('link[rel="icon"]')
      .evaluateAll((all) => all.map((link) => link.getAttribute("href")));
    assert.equal(icons.length, 1);
    assert.match(icons[0], /^\/media\/.+\.png$/);
    assert.equal((await visitor.request.get(site + icons[0])).status(), 200);
    const app = await (await visitor.request.get(`${site}/manifest.webmanifest`)).json();
    assert.equal(app.name, "Regal Kandy");
    assert.equal(app.icons[0].src, icons[0]);
    await visitor.context().close();
  });

  it("fits on a phone and has no mistakes in it", async () => {
    const paths = [
      "/admin",
      "/admin/films",
      "/admin/films/new",
      "/admin/site",
      "/admin/site?part=home",
      "/admin/admins",
      "/admin/account",
      "/admin/connections",
    ];
    await page.setViewportSize({ width: 360, height: 740 });
    for (const path of paths) {
      await page.goto(site + path);
      await page.locator("h1").waitFor();
      const extra = await page.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      );
      assert.ok(extra <= 0, `${path} is ${extra}px too wide`);
    }
    await page.getByRole("button", { name: "Menu" }).click();
    await page.getByRole("dialog").getByRole("link", { name: "Overview" }).click();
    await page.getByRole("heading", { name: "Hello, Kumari" }).waitFor();
    await page.setViewportSize(computer.viewport);
    assert.deepEqual(problems, []);
  });
});
