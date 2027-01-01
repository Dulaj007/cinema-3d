// Popcorn in a real Chrome: on the menu, on the bill, on the ticket and over the counter.
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { computer, patience, phone, soon, start, watch } from "./site.mjs";

const KEY = "three-random-words";
let site;
let browser;
let stop;
let desk;
let problems;

before(async () => {
  ({ site, browser, stop } = await start(
    Number(process.env.FOOD_PORT ?? 4177),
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
  await title(desk, "Hello, Kumari");
});
after(() => stop?.());

const press = (on, name) => on.getByRole("button", { name, exact: true }).click();
const title = (on, name) => on.getByRole("heading", { name, exact: true }).waitFor();
const said = (words) => desk.locator('[role="status"]', { hasText: words }).waitFor();

/** Somebody with a phone who has two seats and is asked for a name. */
async function visitor() {
  const page = await (await browser.newContext(phone)).newPage();
  page.setDefaultTimeout(patience);
  const wrong = watch(page);
  await page.goto(`${site}/schedule`);
  await press(page, soon.name);
  await page.locator('main a[href^="/book/"]').first().click();
  await press(page, "Continue");
  await page.getByLabel("Name").fill("Nimal");
  await page.getByLabel("Mobile number").fill("071 234 5678");
  return {
    page,
    async leave() {
      assert.deepEqual(wrong, []);
      await page.context().close();
    },
  };
}

describe("food", { timeout: 300_000 }, () => {
  it("is ordered with the seats, and a code makes it cheaper", async () => {
    const { page, leave } = await visitor();
    await press(page, "Add Salted popcorn");
    await press(page, "Salted popcorn: one more");
    await press(page, "Add Cola");
    await press(page, "Cola: one less");
    await press(page, "Add Cola");
    // 2 x 800, 2 x 650 and 350.
    await page.getByRole("button", { name: "Pay Rs. 3,250" }).waitFor();
    await press(page, "I have a code");
    const code = page.getByLabel("Your code");
    await code.fill("nothing");
    await code.press("Enter");
    await page.getByText("We do not know this code.").waitFor();
    await code.fill("hello 10");
    await press(page, "Use it");
    await page.getByText("Say hello, 10% off").waitFor();

    // Back from the payment everything is still there.
    await press(page, "Pay Rs. 2,925");
    await page.waitForURL("**/pay/*");
    await press(page, "Cancel");
    await title(page, "Not paid yet.");
    await page.getByRole("link", { name: "Other seats" }).click();
    await page.locator('[data-seat][data-state="yours"]').first().waitFor();
    await page.getByText("Rs. 2,925").waitFor();
    await press(page, "Continue");
    await page.getByLabel("Name").fill("Nimal");
    await page.getByLabel("Mobile number").fill("071 234 5678");
    await press(page, "Pay Rs. 2,925");
    await page.waitForURL("**/pay/*");
    await press(page, "Pay");
    await title(page, "Paid. Enjoy the film.");
    await page.getByText("2 Salted popcorn, 1 Cola").waitFor();
    await page.getByText("At the counter, with this code.").waitFor();
    await leave();
  });

  it("is changed in the admin panel", async () => {
    await desk.goto(`${site}/admin/food/new`);
    await desk.getByLabel("Name").fill("Kottu");
    await desk.getByLabel("Price in rupees").fill("900");
    await desk.getByLabel("Heading").fill("Hot");
    await press(desk, "Put it on the menu");
    await title(desk, "Food");
    const nachos = desk.locator("li", { hasText: "Nachos" });
    await press(nachos, "Mark sold out");
    await said("Nobody can order it now.");

    await desk.goto(`${site}/admin/offers/new`);
    await desk.getByLabel("Title").fill("Hot evening");
    await desk.getByLabel("Per cent").fill("50");
    await desk.getByLabel("Off", { exact: true }).selectOption("Food");
    await desk.getByLabel("Who knows it").selectOption("secret");
    await press(desk, "Add the offer");
    await desk.getByText("Nobody could find this offer. It needs a code.").waitFor();
    await desk.getByLabel("Who knows it").selectOption("open");
    await press(desk, "Add the offer");
    await title(desk, "Offers");

    await desk.goto(`${site}/food`);
    await title(desk, "Hot evening");
    await title(desk, "Kottu");
    assert.equal(await desk.getByText("Nachos").count(), 0);

    // It counts by itself.
    const { page, leave } = await visitor();
    await press(page, "Add Kottu");
    await page.getByText("Hot evening").waitFor();
    await page.getByText("−Rs. 450").waitFor();
    await page.getByText("At the counter", { exact: true }).click();
    await press(page, "Reserve my seats");
    await page.getByText("To pay: Rs. 2,050").waitFor();
    await leave();
  });

  it("is handed out once it is paid", async () => {
    // The list is about today, and these films are later. The order itself has the button too.
    await desk.goto(`${site}/admin/pickup`);
    await desk.getByText("Nothing to hand out.").waitFor();
    await desk.goto(`${site}/admin/orders?status=paid`);
    await desk.getByRole("link", { name: /Nimal/ }).click();
    await desk.getByText("Not handed out yet").waitFor();
    await press(desk, "Food handed out");
    await said("Handed out.");
    await press(desk, "The food is still here");
    await said("Not handed out yet.");
    assert.deepEqual(problems, []);
  });
});
