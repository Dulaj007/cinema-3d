// The admin panel in a real Chrome: from an empty database to a cinema that sells.
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import sharp from "sharp";
import { computer, phone, start, watch, patience } from "./site.mjs";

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
  ({ site, browser, stop } = await start(
    Number(process.env.ADMIN_PORT ?? 4174),
    {
      ADMIN_SETUP_KEY: KEY,
    },
    { flat: true },
  ));
  page = await (await browser.newContext(computer)).newPage();
  page.setDefaultTimeout(patience);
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
    nimal.setDefaultTimeout(patience);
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

  it("opens a cinema, draws a hall and fills it with times", async () => {
    await page.goto(`${site}/admin/cinemas/new`);
    await fill(page, { Name: "Galle Fort Cinema" });
    await press(page, "Add the cinema");
    await page.getByText("Visitors choose their cinema by the town.").waitFor();
    await fill(page, {
      Town: "Galle",
      Address: "Church Street 1\nGalle",
      Phone: "091 222 3344",
      Position: "6.03, 80.21",
    });
    await press(page, "Add the cinema");
    await page.waitForURL("**/admin/cinemas/galle-fort-cinema?added=1");

    await fill(page, { "Name of a new hall": "Hall 1" });
    await press(page, "Add and draw it");
    await page.waitForURL("**/admin/halls/galle-fort-cinema-1");
    await page.getByText("140 seats, 10 rows").waitFor();
    await page.getByText("Start with a simple hall").click();
    await fill(page, { Rows: "6", "Seats in a row": "12", "Rows of couple boxes": "1" });
    await press(page, "Draw it");
    await page.getByText("84 seats, 7 rows").waitFor();
    // One seat less for a wheelchair, and a whole box less at the back.
    await page.getByRole("button", { name: "Seat G12", exact: true }).click();
    await page.getByRole("button", { name: "Seat A3", exact: true }).click();
    await page.getByText("81 seats, 7 rows").waitFor();
    await fill(page, { Adult: "950" });
    await page.getByLabel(/^Open/).check();
    await press(page, "Save the hall");
    await says(page, "Saved.");
    await page.getByText("81 seats. Tap one").waitFor();
    // The hall is built once for a change, and not again and again.
    await page.locator('[data-hall="flat"]').waitFor();
    const built = await page.evaluate(async () => {
      let times = 0;
      const get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (...all) {
        times++;
        return get.apply(this, all);
      };
      await new Promise((done) => setTimeout(done, 1800));
      return times;
    });
    assert.equal(built, 0);

    const day = (ahead) =>
      new Date(Date.now() + 5.5 * 3_600_000 + ahead * 86_400_000)
        .toISOString()
        .slice(0, 10);
    await page.goto(`${site}/admin/times?cinema=galle-fort-cinema&day=${day(2)}`);
    await page.getByLabel("Film", { exact: true }).selectOption("eka-gei-sokari");
    await fill(page, { Times: "10:30, half past two" });
    await press(page, "Add");
    await page.getByText("“half past two” is not a time.").waitFor();
    await fill(page, { Times: "10:30, 2 pm, 3 pm", "Last day": day(3) });
    await press(page, "Add");
    await says(page, "4 times added, 2 left out.");
    const list = page.locator("main li");
    await list.filter({ hasText: "2:00 PM" }).waitFor();
    assert.equal(await list.filter({ hasText: "3:00 PM" }).count(), 0, "no overlap");

    // The first film moves, but not into the second one.
    const first = list.filter({ hasText: "10:30 AM" });
    await first.locator("summary").first().click();
    await fill(first, { Time: "1 pm" });
    await press(first, "Save");
    await first.getByText(/is on from 2:00 PM/).waitFor();
    await fill(first, { Time: "11 am" });
    await press(first, "Save");
    await says(page, "Saved.");
    await list.filter({ hasText: "11:00 AM" }).waitFor();

    await fill(page, { From: day(4), To: day(5) });
    await press(page, "Copy this day");
    await says(page, "4 times added.");

    // A visitor chooses the new cinema and takes a seat in the hall that was just drawn.
    const visitor = await (await browser.newContext(phone)).newPage();
    visitor.setDefaultTimeout(patience);
    const wrong = watch(visitor);
    // The window that books from every page knows them as well.
    const { week } = await (await visitor.request.get(`${site}/api/programme`)).json();
    const here = week.flatMap(({ shows }) =>
      shows.filter(({ cinema }) => cinema === "galle-fort-cinema"),
    );
    assert.equal(here.length, 8);
    await visitor.goto(`${site}/schedule`);
    await visitor.getByRole("button", { name: /Choose another one/ }).click();
    await visitor.getByRole("button", { name: /Galle Fort Cinema/ }).click();
    const link = visitor.locator('a[href*="/book/galle-fort-cinema-1-"]').first();
    await link.waitFor();
    await link.click();
    await visitor.locator('[data-seat="G11"]').waitFor();
    assert.equal(await visitor.locator("[data-seat]").count(), 81);
    await visitor.getByText("Rs. 1,900").waitFor();
    assert.deepEqual(wrong, []);
    await visitor.context().close();

    // Used halls stay, because tickets belong to them.
    await page.goto(`${site}/admin/halls/galle-fort-cinema-1`);
    // With a mouse nobody can push the map to the side, so all of it has to be there.
    const map = page.locator(".seat-map").last();
    await map.waitFor();
    assert.ok(
      await map.evaluate((e) => e.offsetWidth <= e.parentElement.clientWidth),
      "the map is cut off",
    );
    await press(page, "Remove this hall");
    await says(page, "This hall has times ahead.");
  });

  it("removes the samples when the real thing starts", async () => {
    await page.goto(`${site}/admin/site?part=samples`);
    await press(page, "Remove the samples");
    await says(page, "The samples are gone.");
    const visitor = await (await browser.newContext(computer)).newPage();
    await visitor.goto(`${site}/schedule`);
    assert.equal(await visitor.getByText("Demo with sample times").count(), 0);
    await visitor.goto(`${site}/visit`);
    await visitor.getByText("Galle Fort Cinema").first().waitFor();
    assert.equal(await visitor.getByText("Lakeside Cinema").count(), 0);
    await visitor.goto(`${site}/movies`);
    await visitor.getByText("Eka Gei Sokari").first().waitFor();
    assert.equal(await visitor.getByText("Shrek 5").count(), 0);
    await visitor.context().close();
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
      "/admin/cinemas",
      "/admin/cinemas/new",
      "/admin/cinemas/galle-fort-cinema",
      "/admin/halls/galle-fort-cinema-1",
      "/admin/times",
      "/admin/site",
      "/admin/site?part=home",
      "/admin/site?part=sales",
      "/admin/orders",
      "/admin/people",
      "/admin/door",
      "/admin/sell",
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
