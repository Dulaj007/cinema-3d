// A ticket in a real Chrome: booked on a phone, paid, shown at the door, and called off.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, describe, it } from "node:test";
import { chromium } from "playwright-core";
import sharp from "sharp";
import { computer, patience, phone, soon, start, watch } from "./site.mjs";

const KEY = "three-random-words";
let site;
let browser;
let stop;
/** The owner at the counter. */
let desk;
let problems;
/** Address of a show. */
let show;

before(async () => {
  ({ site, browser, stop } = await start(
    Number(process.env.ORDERS_PORT ?? 4175),
    { ADMIN_SETUP_KEY: KEY },
    { flat: true },
  ));
  desk = await (await browser.newContext(computer)).newPage();
  desk.setDefaultTimeout(patience);
  desk.on("dialog", (dialog) => dialog.accept());
  problems = watch(desk);
  await desk.goto(`${site}/admin/setup`);
  for (const [label, value] of Object.entries({
    "Your name": "Kumari Perera",
    Email: "kumari@example.com",
    "Setup key": KEY,
    Password: "tea-train-mist",
  }))
    await desk.getByLabel(label, { exact: true }).fill(value);
  await press(desk, "Open the panel");
  await desk.getByRole("heading", { name: "Hello, Kumari" }).waitFor();
});
after(() => stop?.());

const press = (on, name) => on.getByRole("button", { name, exact: true }).click();
const title = (on, name) => on.getByRole("heading", { name, exact: true }).waitFor();
const yours = (page) =>
  page
    .locator('[data-seat][data-state="yours"]')
    .evaluateAll((seats) => seats.map((seat) => seat.dataset.seat).sort());
const code = async (page) =>
  (await page.locator("article").getByText(/^C3-/).first().innerText()).trim();

/** Somebody with a phone of their own. */
async function visitor(path) {
  const page = await (await browser.newContext(phone)).newPage();
  page.setDefaultTimeout(patience);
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
async function book(page, name, way) {
  const seats = await yours(page);
  await press(page, "Continue");
  await page.getByLabel("Name").fill(name);
  await page.getByLabel("Mobile number").fill("071 234 5678");
  await page.getByText(way, { exact: true }).click();
  return seats;
}

describe("a ticket", { timeout: 300_000 }, () => {
  let paid;
  let ticket;
  let kept;

  it("is paid on the payment page", async () => {
    const { page, leave } = await visitor("/schedule");
    await press(page, soon.name);
    await page.locator('main a[href^="/book/"]').first().click();
    await page.waitForURL("**/book/*");
    show = new URL(page.url()).pathname;
    const first = await book(page, "Nimal", "Test payment");
    await press(page, "Pay Rs. 1,600");
    await page.waitForURL("**/pay/*");

    // Somebody else cannot have these seats while Nimal looks for the card.
    const other = await visitor(show);
    for (const seat of first)
      await other.page.locator(`[data-seat="${seat}"][data-state="taken"]`).waitFor();
    const second = await book(other.page, "Kamala", "At the counter");
    assert.ok(second.every((seat) => !first.includes(seat)));

    // Nimal changes his mind, and the seats are free again.
    await press(page, "Cancel");
    await title(page, "Not paid yet.");
    await page.getByRole("link", { name: "Other seats" }).click();
    await page.waitForURL(`**${show}`);
    for (const seat of first)
      await page.locator(`[data-seat="${seat}"][data-state="yours"]`).waitFor();

    await book(page, "Nimal", "Test payment");
    await press(page, "Pay Rs. 1,600");
    await press(page, "Pay");
    await title(page, "Paid. Enjoy the film.");
    paid = await code(page);
    ticket = new URL(page.url()).pathname;

    await press(other.page, "Reserve my seats");
    await title(other.page, "Your seats are kept.");
    await other.page.getByText("To pay: Rs. 1,600").waitFor();
    kept = await code(other.page);
    await other.leave();

    // It stays on the phone.
    await page.goto(`${site}/tickets`);
    assert.equal(await code(page), paid);
    await leave();
  });

  it("is found by the cinema", async () => {
    await desk.goto(`${site}/admin/orders`);
    await desk.getByText("2 orders, Rs. 3,200").waitFor();
    await desk.getByLabel("Code, name, phone or email").fill("kamala");
    await press(desk, "Find");
    await desk.getByText("1 order, Rs. 1,600").waitFor();
    await desk.getByRole("link", { name: new RegExp(kept) }).click();
    await title(desk, kept);
    await press(desk, "Paid in cash");
    await desk.locator('[role="status"]', { hasText: "Paid." }).waitFor();
    await desk
      .getByRole("button", { name: "Paid in cash" })
      .waitFor({ state: "detached" });
    await desk.getByText(/, cash$/).waitFor();

    const answer = await desk.request.get(`${site}/admin/orders-export?q=nimal`);
    const table = await answer.text();
    assert.match(answer.headers()["content-type"], /text\/csv/);
    // The heading, the order that is paid, and the one that Nimal gave up.
    assert.equal(table.trim().split("\r\n").length, 3);
    assert.ok(table.includes(`"${paid}"`) && table.includes('"+94712345678"'));
  });

  it("opens the door once", async () => {
    await desk.goto(`${site}/admin/door`);
    const ask = async (text, words) => {
      await desk.getByLabel("Code of the ticket").fill(text);
      await press(desk, "Check");
      await title(desk, words);
    };
    // The film is not today.
    await ask(paid.toLowerCase(), "Another film");
    await press(desk, "Let in anyway");
    await title(desk, "Come in");
    await ask(paid, "Used already");
    await ask("C3-AAAAAA", "Unknown code");
    await ask(kept, "Another film");
    await press(desk, "Let in anyway");
    await title(desk, "Come in");
    await press(desk, "That was a mistake");
    await desk.getByText("The answer appears here.").waitFor();
  });

  it("is read by the camera", async () => {
    // A camera that sees nothing but the code of this ticket.
    const { page, leave } = await visitor(ticket);
    const shape = await page
      .getByRole("img", { name: "QR code of the ticket" })
      .locator("path")
      .evaluate((path) => ({
        d: path.getAttribute("d"),
        box: path.ownerSVGElement.getAttribute("viewBox"),
      }));
    await leave();
    const folder = mkdtempSync(join(tmpdir(), "cinema-camera-"));
    const film = join(folder, "ticket.mjpeg");
    const picture = await sharp(
      Buffer.from(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${shape.box}" width="300" height="300"><path d="${shape.d}"/></svg>`,
      ),
    )
      .flatten({ background: "#fff" })
      .toBuffer();
    writeFileSync(
      film,
      await sharp({
        create: { width: 640, height: 480, channels: 3, background: "#888" },
      })
        .composite([{ input: picture }])
        .jpeg({ quality: 90 })
        .toBuffer(),
    );
    const camera = await chromium.launch({
      channel: "chrome",
      args: [
        "--use-fake-ui-for-media-stream",
        "--use-fake-device-for-media-stream",
        `--use-file-for-fake-video-capture=${film}`,
      ],
    });
    const context = await camera.newContext({
      ...phone,
      storageState: await desk.context().storageState(),
    });
    const door = await context.newPage();
    door.setDefaultTimeout(patience);
    await door.goto(`${site}/admin/door`);
    await press(door, "Start the camera");
    await title(door, "Used already");
    await door.getByText(paid).waitFor();
    await camera.close();
    rmSync(folder, { recursive: true, force: true, maxRetries: 5 });
  });

  it("is sold at the counter", async () => {
    await desk.goto(`${site}/admin/sell`);
    await desk.getByRole("link", { name: soon.name }).click();
    await desk.locator(`a[href="/admin/sell/${show.split("/").pop()}"]`).click();
    await press(desk, "Continue");
    await press(desk, "Rs. 1,600 received");
    await title(desk, "Sold");
    await desk.getByRole("img", { name: "QR code of the ticket" }).waitFor();
    const sold = (await desk.locator(".paper").getByText(/^C3-/).innerText()).trim();
    await desk.goto(`${site}/admin/orders?q=${sold}`);
    await desk.getByText("Sold by Kumari Perera").waitFor();
  });

  it("is cancelled when the film is called off", async () => {
    const { page, leave } = await visitor(show);
    await book(page, "Saman", "At the counter");
    await press(page, "Reserve my seats");
    await title(page, "Your seats are kept.");
    const order = page.url();

    const id = show.split("/").pop();
    await desk.goto(`${site}/admin/times?day=${soon.day}`);
    const row = desk.locator("details", { has: desk.locator(`input[value="${id}"]`) });
    await row.locator("summary").first().click();
    await row.getByText("8 sold").waitFor();
    await press(row, "Call it off");
    await desk.locator('[role="status"]', { hasText: "Called off." }).waitFor();

    await page.goto(order);
    await title(page, "This order is cancelled.");
    await page.goto(`${site}/tickets`);
    await page.getByText("Cancelled").waitFor();
    await leave();
    assert.equal((await fetch(site + show)).status, 404, "nobody can book it any more");
    assert.deepEqual(problems, []);
  });
});
