// Starts the finished site for a browser test, with a database of its own.
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

export const phone = {
  viewport: { width: 390, height: 740 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
};
export const computer = { viewport: { width: 1366, height: 768 } };

export async function start(port, env = {}) {
  const data = mkdtempSync(join(tmpdir(), "cinema-test-"));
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
        DATABASE_URL: "",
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
  const browser = await chromium.launch({
    channel: "chrome",
    // The machines of the pipeline have no graphics card.
    args: process.env.CI
      ? [
          "--use-angle=swiftshader",
          "--enable-unsafe-swiftshader",
          "--ignore-gpu-blocklist",
        ]
      : ["--ignore-gpu-blocklist"],
  });
  return {
    site: `http://localhost:${port}`,
    browser,
    async stop() {
      await browser.close();
      const gone = new Promise((done) => server.once("exit", done));
      server.kill();
      await gone;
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
