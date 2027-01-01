// The site as an app: booking from every page, the trailer, and very small phones.
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { patience, phone, soon, start, watch } from "./site.mjs";

let site;
let browser;
let stop;

before(async () => {
  ({ site, browser, stop } = await start(
    Number(process.env.PHONE_PORT ?? 4179),
    {},
    { flat: true },
  ));
});
after(() => stop?.());

async function open(path, options = phone) {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  page.setDefaultTimeout(patience);
  // What the page asks YouTube for, without asking YouTube.
  const asked = [];
  await context.route(/youtube|ytimg|googlevideo/, (route) => {
    asked.push(route.request().url());
    return route.fulfill({ contentType: "text/html", body: "<p>A film</p>" });
  });
  const problems = watch(page);
  await page.goto(site + path);
  return { page, problems, asked, close: () => context.close() };
}

const header = (page) => page.getByRole("banner").getByRole("link", { name: "Book" });
const times = (dialog) => dialog.getByRole("link", { name: /Choose seats/ });

describe("the phone", () => {
  it("books from a page that has nothing to do with films", async () => {
    const { page, problems, close } = await open("/food");
    // Without JavaScript it is a way to the times.
    assert.equal(await header(page).getAttribute("href"), "/schedule");
    await header(page).tap();
    const dialog = page.getByRole("dialog", { name: "Book a seat" });
    await dialog.getByRole("button", { name: soon.name, exact: true }).tap();
    assert.ok((await dialog.getByRole("heading", { level: 3 }).count()) > 1);
    await times(dialog).first().tap();
    await page.waitForURL(/\/book\/.+/);
    await page.goBack();
    await page.waitForURL(/\/food$/);
    assert.equal(await dialog.isVisible(), false);
    assert.deepEqual(problems, []);
    await close();
  });

  it("keeps booking in reach on the page of a film", async () => {
    const { page, problems, close } = await open("/movies/king");
    const bar = page.getByText(/^Next: /);
    await page.getByRole("heading", { name: "Choose a time" }).waitFor();
    await page.getByRole("heading", { name: "Good to know" }).scrollIntoViewIfNeeded();
    await bar.waitFor();
    await page.getByRole("main").getByRole("link", { name: "Book", exact: true }).tap();
    const dialog = page.getByRole("dialog", { name: "Book a seat" });
    const films = dialog.getByRole("heading", { level: 3 });
    await films.first().waitFor();
    assert.deepEqual(await films.allTextContents(), ["King"]);
    // The other films of the same day, whatever is still to come today
    const day = dialog.getByRole("button", { name: soon.name });
    await day.tap();
    await dialog.getByRole("button", { name: "Show all movies" }).tap();
    await films.nth(1).waitFor();
    assert.equal(await day.getAttribute("aria-pressed"), "true");
    await dialog.getByRole("button", { name: "Close" }).tap();
    await dialog.waitFor({ state: "hidden" });
    assert.deepEqual(problems, []);
    await close();
  });

  it("says so when the times do not arrive, and still leads to them", async () => {
    const { page, close } = await open("/visit");
    await page.route("**/api/programme", (route) => route.abort());
    await header(page).tap();
    await page.getByRole("link", { name: "Open all times" }).tap();
    await page.waitForURL(/\/schedule$/);
    await close();
  });

  it("asks YouTube for nothing before somebody wants the trailer", async () => {
    const { page, asked, problems, close } = await open("/movies/king");
    await page.getByRole("button", { name: "Watch the trailer of King" }).waitFor();
    await page.waitForLoadState("load");
    assert.deepEqual(asked, []);
    await page.getByRole("button", { name: "Watch the trailer of King" }).tap();
    const dialog = page.getByRole("dialog", { name: "Trailer of King" });
    await dialog.frameLocator("iframe").getByText("A film").waitFor();
    assert.match(asked[0], /^https:\/\/www\.youtube-nocookie\.com\/embed\/[\w-]{11}\?/);
    await dialog.getByRole("button", { name: "Close" }).tap();
    // The video has to stop, and not only to be out of sight.
    await page.locator("iframe").waitFor({ state: "detached" });
    assert.deepEqual(problems, []);
    await close();
  });

  it("has no ticket prices on the front page", async () => {
    const { page, close } = await open("/");
    assert.doesNotMatch(await page.locator("body").innerText(), /\bRs\b|\bLKR\b/);
    await close();
  });

  it("fits the smallest phones", async () => {
    const small = { ...phone, viewport: { width: 320, height: 568 } };
    const { page, close } = await open("/", small);
    for (const path of ["/", "/movies/king", "/schedule", "/food", "/profile"]) {
      await page.goto(site + path);
      const wide = await page.evaluate(() => document.documentElement.scrollWidth);
      assert.ok(wide <= 320, `${path} is ${wide} wide`);
      const name = await page
        .getByRole("banner")
        .getByRole("link", { name: /home$/ })
        .boundingBox();
      assert.ok(name.height < 50, `the name breaks on ${path}`);
    }
    await header(page).tap();
    const dialog = page.getByRole("dialog", { name: "Book a seat" });
    await times(dialog).first().waitFor();
    // Words for people who listen to the page are one pixel wide on purpose.
    const cut = await dialog.evaluate((element) =>
      [element, ...element.querySelectorAll("*")]
        .filter((part) => part.clientWidth > 1 && part.scrollWidth > part.clientWidth + 1)
        .map((part) => `${part.tagName} ${part.textContent.slice(0, 40)}`),
    );
    assert.deepEqual(cut, []);
    await close();
  });
});
