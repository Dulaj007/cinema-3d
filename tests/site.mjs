// Starts the finished site for a browser test, with a database of its own.
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import postgres from "postgres";

export const phone = {
  viewport: { width: 390, height: 740 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
};
export const computer = { viewport: { width: 1366, height: 768 } };

/** How long a test waits for something. The machines of the pipeline are slow. */
export const patience = process.env.CI ? 30_000 : 8_000;

/** The day that tests book for. Not a Tuesday, because one of the samples makes those cheaper. */
export const soon = (() => {
  const day = (ahead) =>
    new Date(Date.now() + 5.5 * 3_600_000 + ahead * 86_400_000)
      .toISOString()
      .slice(0, 10);
  const weekday = new Date(day(1)).getUTCDay();
  const date = weekday === 2 ? day(2) : day(1);
  const month = new Date(date).toLocaleString("en-US", {
    month: "short",
    timeZone: "UTC",
  });
  return {
    day: date,
    /** As it stands on the buttons. */
    name: weekday === 2 ? `Wed ${Number(date.slice(8))} ${month}` : "Tomorrow",
  };
})();

/**
 * With POSTGRES_SERVER every test gets an empty database on that server instead of a folder:
 * POSTGRES_SERVER=postgres://postgres:secret@localhost npm run test:browser
 */
async function database(name) {
  const server = process.env.POSTGRES_SERVER;
  if (!server) return { url: "", drop: () => {} };
  const on = async (order) => {
    const sql = postgres(server, { max: 1, onnotice: () => {} });
    await sql.unsafe(order);
    await sql.end();
  };
  await on(`drop database if exists ${name} with (force)`);
  await on(`create database ${name}`);
  const url = new URL(server);
  url.pathname = `/${name}`;
  return { url: url.href, drop: () => on(`drop database ${name} with (force)`) };
}

/** Chrome. flat: without 3D, for tests that are about something else. The hall costs a slow machine most. */
export async function chrome({ flat } = {}) {
  const browser = await chromium.launch({
    channel: "chrome",
    // The machines of the pipeline have no graphics card.
    args: flat
      ? ["--disable-gpu", "--disable-3d-apis"]
      : process.env.CI
        ? [
            "--use-angle=swiftshader",
            "--enable-unsafe-swiftshader",
            "--ignore-gpu-blocklist",
          ]
        : ["--ignore-gpu-blocklist"],
  });
  // Nobody is asked about cookies, unless a test wants to see the question.
  const open = browser.newContext.bind(browser);
  browser.newContext = async ({ cookies, ...options } = {}) => {
    const context = await open(options);
    if (cookies !== "ask")
      await context.addInitScript(() => {
        localStorage["cinema3d:count"] ??= JSON.stringify({ say: "no", at: Date.now() });
      });
    return context;
  };
  return browser;
}

/** The built site with a database of its own, and a browser to look at it. */
export async function start(port, env = {}, { flat } = {}) {
  const data = mkdtempSync(join(tmpdir(), "cinema-test-"));
  const { url, drop } = await database(`cinema_${port}`);
  const server = spawn(
    process.execPath,
    [
      fileURLToPath(new URL("../node_modules/next/dist/bin/next", import.meta.url)),
      "start",
      "-p",
      String(port),
    ],
    {
      stdio: ["ignore", "pipe", "inherit"],
      env: {
        ...process.env,
        DATABASE_URL: url,
        DATA_DIR: data,
        PAGES_IN_MEMORY: "1",
        NEXT_PUBLIC_SITE_URL: `http://localhost:${port}`,
        ...env,
      },
    },
  );
  await new Promise((resolve, reject) => {
    server.stdout.on("data", (text) => String(text).includes("Ready") && resolve());
    server.once("exit", () =>
      reject(
        new Error(
          `The server did not start. Is port ${port} free, and is there a build?`,
        ),
      ),
    );
  });
  const browser = await chrome({ flat });
  return {
    site: `http://localhost:${port}`,
    browser,
    async stop() {
      await browser.close();
      const gone = new Promise((done) => server.once("exit", done));
      server.kill();
      await gone;
      await drop();
      rmSync(data, { recursive: true, force: true, maxRetries: 5 });
    },
  };
}

/** Collects everything that goes wrong on a page. */
export function watch(page) {
  const problems = [];
  page.on("pageerror", (error) => problems.push(error.message));
  page.on(
    "console",
    (message) => message.type() === "error" && problems.push(message.text()),
  );
  page.on(
    "response",
    (response) =>
      response.status() >= 400 && problems.push(`${response.status()} ${response.url()}`),
  );
  return problems;
}
