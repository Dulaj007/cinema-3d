// The question about cookies in a real Chrome, and what the cinema learns from the answers.
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { computer, patience, phone, soon, start, watch } from "./site.mjs";

const KEY = "three-random-words";
let site;
let browser;
let stop;
before(async () => {
  ({ site, browser, stop } = await start(
    Number(process.env.NUMBERS_PORT ?? 4178),
    { ADMIN_SETUP_KEY: KEY },
    { flat: true },
  ));
});
after(() => stop?.());

const press = (on, name) => on.getByRole("button", { name, exact: true }).click();
const title = (on, name) => on.getByRole("heading", { name, exact: true }).waitFor();

/** Somebody new, with everything that is sent about them. */
async function visitor(path) {
  const page = await (await browser.newContext({ ...phone, cookies: "ask" })).newPage();
  page.setDefaultTimeout(patience);
  const wrong = watch(page);
  const sent = [];
  page.on("request", (request) => {
    if (!request.url().endsWith("/api/count")) return;
    const { step } = request.postDataJSON();
    sent.push(step ?? request.method());
  });
  await page.goto(site + path);
  await page.getByRole("region", { name: "Cookies" }).waitFor();
  return {
    page,
    sent,
    async leave() {
      assert.deepEqual(wrong, []);
      await page.context().close();
    },
  };
}
/** Waits for the answer to the last step, so that the numbers are complete. */
const counted = (page, tap) =>
  Promise.all([
    page.waitForResponse((answer) => answer.url().endsWith("/api/count")),
    tap(),
  ]);

describe("a visit", { timeout: 180_000 }, () => {
  let first;

  it("is not counted before a yes, and not after a no", async () => {
    const { page, sent, leave } = await visitor("/movies/shrek-5");
    await page.goto(`${site}/movies`);
    assert.deepEqual(sent, []);
    await press(page, "Only needed");
    await page.goto(`${site}/movies/shrek-5`);
    await title(page, "Shrek 5");
    await page.waitForLoadState("load");
    assert.equal(await page.getByRole("region", { name: "Cookies" }).count(), 0);
    assert.deepEqual(sent, []);
    await leave();
  });

  it("is counted step by step after a yes", async () => {
    first = await visitor("/schedule");
    const { page, sent } = first;
    await counted(page, () => press(page, "Accept all"));
    await press(page, soon.name);
    const show = page.locator('main a[href^="/book/"]').first();
    await counted(page, () => show.click());
    await counted(page, () => press(page, "Continue"));
    await page.getByLabel("Name").fill("Nimal");
    await page.getByLabel("Mobile number").fill("071 234 5678");
    await page.getByText("At the counter", { exact: true }).click();
    await press(page, "Reserve my seats");
    await title(page, "Your seats are kept.");
    assert.deepEqual(sent, ["visit", "time", "seats", "pay", "done"]);

    // Somebody else only looks.
    const other = await visitor("/movies/shrek-5");
    await counted(other.page, () => press(other.page, "Accept all"));
    await other.page.waitForTimeout(300);
    assert.deepEqual(other.sent.sort(), ["film", "visit"]);
    await other.leave();
  });

  it("is a number in the admin panel, until the visitor changes their mind", async () => {
    const desk = await (await browser.newContext(computer)).newPage();
    desk.setDefaultTimeout(patience);
    const problems = watch(desk);
    await desk.goto(`${site}/admin/setup`);
    for (const [label, value] of Object.entries({
      "Your name": "Kumari Perera",
      Email: "kumari@example.com",
      "Setup key": KEY,
      Password: "tea-train-mist",
    }))
      await desk.getByLabel(label, { exact: true }).fill(value);
    await press(desk, "Open the panel");
    await title(desk, "Hello, Kumari");
    const figure = (name) =>
      desk.locator("dl > div", { hasText: name }).locator("dd").innerText();
    await desk.goto(`${site}/admin/numbers`);
    await title(desk, "How far they get");
    assert.equal(await figure("Visitors"), "2");
    assert.equal(await figure("Of 100"), "50");
    await desk.getByText("1 person stopped after “looked at a film”.").waitFor();
    await desk.getByRole("link", { name: "Shrek 5" }).click();
    await title(desk, "Shrek 5");
    assert.equal(await figure("People who looked at it"), "1");
    assert.equal(await figure("Got tickets"), "0");

    const { page, leave } = first;
    await press(page, "Cookies");
    await counted(page, () => press(page, "Only needed"));
    await leave();
    await desk.goto(`${site}/admin/numbers`);
    assert.equal(await figure("Visitors"), "1");
    assert.deepEqual(problems, []);
  });
});
