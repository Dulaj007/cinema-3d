// Uses the finished site in a real Chrome, the way a visitor does.
//   npm run build && npm run test:browser
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import sharp from "sharp";
import { chrome, computer, patience, phone, soon, start, watch } from "./site.mjs";

const pages = [
  "/",
  "/movies",
  "/movies/king",
  "/movies/shrek-5",
  "/schedule",
  "/food",
  "/hall",
  "/visit",
  "/tickets",
  "/help",
  "/privacy",
  "/terms",
];

let site;
let browser;
let stop;

before(async () => {
  // Like the public demo: without a database every ticket is made on the phone.
  ({ site, browser, stop } = await start(
    Number(process.env.PORT ?? 4173),
    { VERCEL: "1", DATABASE_URL: "" },
    { flat: true },
  ));
});
after(() => stop?.());

/** Opens a page and collects everything that goes wrong on the way. */
async function visit(path, { from = browser, slowly, ...options } = {}) {
  const context = await from.newContext({ ...phone, ...options });
  // Without a graphics card the site keeps the photograph. One test wants the 3D hall nevertheless.
  if (slowly)
    await context.addInitScript(() => {
      const get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, options) {
        return get.call(this, type, { ...options, failIfMajorPerformanceCaveat: false });
      };
      // The hall waits for this one to find out how fast it is.
      WebGL2RenderingContext.prototype.readPixels = () => {};
    });
  const page = await context.newPage();
  page.setDefaultTimeout(patience);
  const problems = watch(page);
  await page.goto(site + path);
  return { page, problems, close: () => context.close() };
}

/** Address of a show that has not started. */
async function tomorrow() {
  const { page, close } = await visit("/schedule");
  await page.getByRole("button", { name: soon.name }).click();
  const address = await page
    .locator('main a[href^="/book/"]')
    .first()
    .getAttribute("href");
  await close();
  return address;
}

/** The hall is there: in 3D, or as a photograph where 3D is not possible. */
const hall = (page, state = ':not([data-hall="photo"])') =>
  page.locator(`[data-hall]${state}`).waitFor({ timeout: 60_000 });
const yours = (page) =>
  page
    .locator('[data-seat][data-state="yours"]')
    .evaluateAll((seats) => seats.map((seat) => seat.dataset.seat).sort());

describe("the site", { timeout: 600_000 }, () => {
  for (const [device, options] of [
    ["a phone", phone],
    ["a computer", computer],
  ])
    it(`books seats on ${device}`, async () => {
      const { page, problems, close } = await visit("/", options);
      await page.getByRole("button", { name: soon.name }).first().click();
      await page.locator('main li a[href^="/book/"]').first().click();
      await hall(page);
      assert.equal(
        (await yours(page)).length,
        2,
        "two good seats are chosen from the start",
      );
      const start = page.url();

      // A couple box, then three people in normal seats.
      await page.locator('[data-box="left"][data-state="free"]').first().click();
      await page.getByText("Rs. 1,800").waitFor();
      await page.getByRole("button", { name: "Children: one more" }).click();
      await page.getByRole("button", { name: "Best seats" }).click();
      const seats = await yours(page);
      assert.equal(seats.length, 3);
      await page.getByText("Rs. 2,000").waitFor();

      // Every tap is one seat, so the three can sit in different corners.
      const free = page.locator('[data-seat][data-state="free"]:not([data-box])');
      const ids = await free.evaluateAll((all) => all.map((seat) => seat.dataset.seat));
      const apart = [ids[0], ids[ids.length >> 1], ids[ids.length - 1]];
      for (const id of apart) await page.locator(`[data-seat="${id}"]`).click();
      assert.deepEqual(await yours(page), [...apart].sort());
      await page.getByRole("button", { name: "Best seats" }).click();

      await page.getByRole("button", { name: "Continue" }).click();
      await page.getByLabel("Name").waitFor();
      // Somebody looks at the form first. Going back at once would catch the router at work.
      await page.waitForTimeout(1000);
      await page.goBack();
      await page.waitForURL(start);
      assert.deepEqual(await yours(page), seats, "the seats are still there");
      await page.getByRole("button", { name: "Continue" }).click();

      await page.getByRole("button", { name: "Make my sample ticket" }).click();
      await page.getByText("Please tell us your name.").waitFor();
      await page.getByLabel("Name").fill("Nimal");
      await page.getByLabel("Mobile number").fill("071 234 5678");
      await page.getByRole("button", { name: "Make my sample ticket" }).click();
      await page.getByText("Sample. Not valid for entry.").waitFor();
      const ticket = page.locator("article");
      for (const text of ["Nimal", "Rs. 2,000"]) await ticket.getByText(text).waitFor();
      assert.equal(
        await page.evaluate(() => JSON.stringify(localStorage).includes("071")),
        false,
        "the number is not kept",
      );

      // These seats are gone now, also after coming back.
      await page.goto(start);
      await hall(page);
      for (const id of seats)
        await page.locator(`[data-seat="${id}"][data-state="taken"]`).waitFor();
      await page.goto(`${site}/tickets`);
      page.on("dialog", (dialog) => dialog.accept());
      await page.getByRole("button", { name: "Remove" }).click();
      await page.getByText("No tickets on this phone yet").waitFor();
      assert.deepEqual(problems, []);
      await close();
    });

  it("shows the view from every place on the front page", async () => {
    const { page, problems, close } = await visit("/", phone);
    const places = page.getByRole("group", { name: "Place in the hall" });
    // It is built when somebody comes close.
    assert.equal(await page.locator("[data-seat]").count(), 0);
    await places.scrollIntoViewIfNeeded();
    await places.getByRole("button", { name: "Couple box" }).click();
    await page.locator('[data-seat][data-state="yours"]').first().waitFor();
    assert.equal((await yours(page)).length, 2, "both seats of the box");
    const seat = page.locator('[data-seat][data-state="free"]:not([data-box])').nth(40);
    const id = await seat.getAttribute("data-seat");
    await seat.click();
    assert.deepEqual(await yours(page), [id]);
    await page.getByText(id, { exact: true }).first().waitFor();
    // Whoever has taken over is not taken somewhere else.
    await page.waitForTimeout(3600);
    assert.deepEqual(await yours(page), [id]);
    assert.deepEqual(problems, []);
    await close();
  });

  it("draws the hall and can be used with the keyboard", async (t) => {
    const solid = await chrome();
    // Also after a mistake: an open browser would keep the whole run waiting.
    t.after(() => solid.close());
    const { page, problems, close } = await visit(await tomorrow(), {
      ...computer,
      from: solid,
      viewport: { width: 900, height: 600 },
      slowly: true,
    });
    await hall(page, '[data-hall="live"]');
    await page.waitForTimeout(800);
    const view = page.getByRole("img", { name: /View of the screen/ });
    const look = async () =>
      sharp(await view.screenshot())
        .resize(60, 12, { fit: "fill" })
        .removeAlpha()
        .raw()
        .toBuffer();
    const straight = await look();
    assert.ok(Math.max(...straight) > 60, "the film lights the hall");
    const [first] = await yours(page);
    await page.locator('[data-seat][tabindex="0"]').focus();
    await page.keyboard.press("ArrowDown");
    const below = await page.evaluate(() => document.activeElement.dataset.seat);
    assert.ok(below && below[0] < first[0], "the next row is one letter earlier");
    await view.focus();
    for (const key of ["ArrowLeft", "ArrowLeft", "ArrowLeft", "ArrowUp"])
      await page.keyboard.press(key);
    await page.waitForTimeout(800);
    const turned = await look();
    assert.ok(
      straight.some((value, i) => Math.abs(value - turned[i]) > 40),
      "the head turns",
    );
    // Without a graphics card every point costs time, so the large view is tested in a small window.
    await page.setViewportSize({ width: 480, height: 400 });
    await page.getByRole("button", { name: "Large view" }).click();
    // It fills the window: no bar lies over it, neither at the top nor at the bottom.
    const covers = await page.evaluate(() =>
      [20, innerHeight / 2, innerHeight - 30].every((y) =>
        document.elementFromPoint(innerWidth / 2, y)?.closest("[data-big]"),
      ),
    );
    assert.ok(covers, "nothing lies over the large view");
    await page.getByRole("button", { name: "Close the large view" }).click();
    await page.getByRole("button", { name: "Large view" }).click();
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Large view" }).waitFor();
    assert.deepEqual(problems, []);
    await close();
  });

  it("sells seats without 3D too", async () => {
    const { page, close } = await visit(await tomorrow());
    await hall(page, '[data-hall="flat"]');
    assert.equal(
      await page
        .locator('img[src*="seat.webp"]')
        .evaluate((image) => image.naturalWidth > 0 && getComputedStyle(image).opacity),
      "1",
    );
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByLabel("Name").waitFor();
    await close();
  });

  it("fits on every screen and has no mistakes in it", async () => {
    const book = await tomorrow();
    await Promise.all(
      [320, 390, 768, 1366].map(async (width) => {
        for (const path of [...pages, book]) {
          const { page, problems, close } = await visit(path, {
            ...(width < 700 ? phone : computer),
            viewport: { width, height: 740 },
          });
          await page.locator("h1").first().waitFor({ state: "attached" });
          const extra = await page.evaluate(
            () => document.documentElement.scrollWidth - innerWidth,
          );
          assert.ok(extra <= 0, `${path} is ${extra}px too wide at ${width}px`);
          assert.equal(
            await page.locator("h1").count(),
            1,
            `${path} needs one main heading`,
          );
          assert.deepEqual(problems, [], `${path} at ${width}px`);
          await close();
        }
      }),
    );
  });

  it("replaces a page that was built days ago", async () => {
    const context = await browser.newContext(phone);
    const page = await context.newPage();
    const orders = [];
    page.on("request", (request) => {
      const { rsc, ...headers } = request.headers();
      if (rsc && !headers["next-router-prefetch"])
        orders.push(new URL(request.url()).pathname);
    });
    // The page is new, but this phone lives three days later.
    await page.clock.install({ time: Date.now() + 3 * 24 * 60 * 60 * 1000 });
    await page.goto(`${site}/schedule`);
    // Seven days were built, and three of them are over.
    const days = page.getByRole("group", { name: "Day" }).getByRole("button");
    await days.nth(4).waitFor({ state: "detached" });
    assert.equal(await days.first().getAttribute("aria-label"), "Today");
    await page.clock.runFor(30_000);
    await page.waitForTimeout(500);
    // Three times, and three more if a new version came in between.
    assert.ok(
      orders.length >= 3 && orders.length <= 6,
      `it asked ${orders.length} times`,
    );
    assert.ok(orders.every((path) => path === "/schedule"));
    await context.close();
  });

  it("tells search engines what it is, and hides sample times from them", async () => {
    const seen = new Set();
    const address = (html) => html.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
    for (const path of pages) {
      const html = await (await fetch(site + path)).text();
      const title = html.match(/<title>(.*?)<\/title>/)?.[1];
      assert.ok(title && !seen.has(title), `${path} needs its own title`);
      seen.add(title);
      // Tickets are private, so that page is not in search results.
      if (path !== "/tickets")
        assert.equal(new URL(address(html)).pathname, path, `${path} needs its address`);
      const description =
        html.match(/<meta name="description" content="([^"]+)"/)?.[1] ?? "";
      assert.ok(description.length > 40, `${path} needs a description`);
      const image = html.match(/<meta property="og:image" content="([^"]+)"/)?.[1];
      assert.equal(
        (await fetch(site + new URL(image).pathname)).status,
        200,
        `${path} needs a picture for previews`,
      );
      for (const [, json] of html.matchAll(
        /<script type="application\/ld\+json">(.*?)<\/script>/gs,
      ))
        assert.ok(!json.includes("ScreeningEvent"), "sample times are not events");
    }
    const map = await (await fetch(`${site}/sitemap.xml`)).text();
    for (const [, address] of map.matchAll(/<loc>(.*?)<\/loc>/g))
      assert.equal((await fetch(site + new URL(address).pathname)).status, 200, address);
    assert.match(await (await fetch(`${site}/robots.txt`)).text(), /Disallow: \/book\//);
  });

  it("has an icon for every browser and home screen", async () => {
    const { page, close } = await visit("/");
    const icons = await page
      .locator('link[rel="icon"], link[rel="apple-touch-icon"], link[rel="manifest"]')
      .evaluateAll((links) => links.map((link) => link.href));
    assert.ok(icons.length >= 4);
    for (const icon of icons) assert.equal((await fetch(icon)).status, 200, icon);
    const manifest = await (
      await fetch(icons.find((icon) => icon.includes("manifest")))
    ).json();
    for (const { src } of manifest.icons)
      assert.equal((await fetch(new URL(src, site))).status, 200, src);
    await close();
  });

  it("still answers at the addresses of the first version, and nowhere else", async () => {
    const where = async (path) => {
      const response = await fetch(site + path, { redirect: "manual" });
      return `${response.status} ${response.headers.get("location") ?? ""}`.trim();
    };
    assert.equal(await where("/screens/standard"), "308 /hall");
    assert.equal(await where("/contact"), "308 /visit");
    for (const path of [
      "/movies/nothing",
      "/book/nothing",
      "/book/misty-lite-1-20200101-0000",
      "/nothing",
    ])
      assert.equal(await where(path), "404", path);
  });
});
