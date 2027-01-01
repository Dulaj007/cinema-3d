// Photographs the 3D hall for pages that only need a picture of it.
//   node tools/stills.mjs            all pictures
//   node tools/stills.mjs king       only the ones of a film
import { mkdir, readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { stripTypeScriptTypes } from "node:module";
import { chromium } from "playwright-core";
import sharp from "sharp";

const page = `<!doctype html><style>body{margin:0;background:#000}canvas{width:100vw;height:100vh;display:block}</style><canvas></canvas>
<script type="module">
import { createHall } from "/src/hall/renderer";
import { MEASURED } from "/src/hall/layout";
const show = { id: "2026-12-26-2000", day: "2026-12-26", time: "20:00" };
import { sampleCrowd } from "/src/lib/samples";
const SEAT_BY_ID = MEASURED.byId;
window.shoot = async (film, seat, pose, lights) => {
  const old = document.querySelector("canvas"), canvas = old.cloneNode();
  old.replaceWith(canvas);
  window.hall?.destroy();
  let ready;
  const drawn = new Promise((done) => (ready = done));
  window.hall = await createHall(canvas, { film, reducedMotion: true, onReady: () => requestAnimationFrame(() => requestAnimationFrame(ready)) });
  if (!window.hall) throw new Error("This Chrome has no WebGL 2");
  // Friends of the photographer keep the seats around the camera free.
  const at = SEAT_BY_ID.get(seat);
  const taken = [...sampleCrowd(show, MEASURED)].filter((id) => { const s = SEAT_BY_ID.get(id); return !at || Math.hypot(s.x - at.x, s.z - at.z) > 1.3; });
  window.hall.seats(new Set(pose ? [] : taken), new Set());
  if (at) window.hall.sit(at, "now"); else window.hall.pose(pose, "now");
  window.hall.lights(lights, "now");
  await drawn;
};
window.ready = true;
</script>`;

const server = createServer(async (request, response) => {
  const path = decodeURIComponent(new URL(request.url, "http://x").pathname);
  try {
    if (path === "/") return response.setHeader("content-type", "text/html").end(page);
    if (path.startsWith("/src/")) {
      const code = stripTypeScriptTypes(await readFile(`.${path}.ts`, "utf8"));
      return response.setHeader("content-type", "text/javascript").end(code);
    }
    response.setHeader("content-type", "image/webp").end(await readFile(`public${path}`));
  } catch {
    response.writeHead(404).end();
  }
});
await new Promise((ready) => server.listen(0, ready));

const only = process.argv[2];
const list = await readFile("src/data/samples.ts", "utf8");
const films = [...list.matchAll(/slug: "([^"]+)"/g)].map((match) => match[1]);
const sample = "avengers-doomsday";
const wide = [1680, 800];
const jobs = [
  ...["K12", "F12", "C12", "B9"].map((seat) => ({
    film: sample,
    seat,
    size: wide,
    out: `public/views/${seat.toLowerCase()}.webp`,
  })),
  {
    film: "king",
    pose: { eye: [0.3, 2.82, 17], yaw: -0.465, pitch: -0.139, roll: 0.015, fov: 96.4 },
    lights: true,
    size: [1680, 1120],
    out: "public/views/hall.webp",
  },
  ...films.map((film) => ({
    film,
    seat: "F12",
    size: [1200, 630],
    out: `public/films/${film}/seat.webp`,
  })),
].filter((job) => !only || job.out.includes(`/${only}/`));

const badge = await sharp("public/icons/icon.svg", { density: 144 })
  .resize(96, 96)
  .png()
  .toBuffer();
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--ignore-gpu-blocklist"],
});
await mkdir("public/views", { recursive: true });
for (const {
  film,
  seat,
  pose,
  lights = false,
  size: [width, height],
  out,
} of jobs) {
  const tab = await browser.newPage({ viewport: { width, height } });
  await tab.goto(`http://localhost:${server.address().port}/`);
  await tab.waitForFunction("window.ready");
  await tab.evaluate(
    ([film, seat, pose, lights]) =>
      window.shoot(`/films/${film}/screen.webp`, seat, pose, lights),
    [film, seat, pose, lights],
  );
  await tab.waitForTimeout(150);
  const photo = await tab.screenshot();
  await sharp(photo).webp({ quality: 78, effort: 5 }).toFile(out);
  // Previews in chats: not every app can show WebP.
  if (out.endsWith("/seat.webp"))
    await sharp(photo)
      .composite([{ input: badge, top: 40, left: 40 }])
      .jpeg({ quality: 76, mozjpeg: true })
      .toFile(out.replace("seat.webp", "og.jpg"));
  if (out.endsWith("/hall.webp"))
    await sharp(photo)
      .resize(1200, 630, { position: "top" })
      .composite([{ input: badge, top: 40, left: 40 }])
      .jpeg({ quality: 78, mozjpeg: true })
      .toFile("public/og.jpg");
  await tab.close();
  console.log(out);
}
await browser.close();
server.close();
