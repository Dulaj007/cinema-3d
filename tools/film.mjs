// Makes the pictures of a film from its poster and one wide still, and prints its colours.
//   node tools/film.mjs <slug> <poster> <still> [part]
// part: which part of the still goes on the screen of the hall, 0 is the top and 1 the bottom.
// Afterwards add the film to src/data/samples.ts and run: node tools/stills.mjs <slug>
import { mkdir } from "node:fs/promises";
import sharp from "sharp";

const [slug, poster, still, part = "0.4"] = process.argv.slice(2);
if (!still) throw new Error("Usage: node tools/film.mjs <slug> <poster> <still> [part]");
const folder = `public/films/${slug}`;
await mkdir(folder, { recursive: true });

await sharp(poster)
  .resize(720, 1080, { fit: "cover", position: "top" })
  .webp({ quality: 78, effort: 5 })
  .toFile(`${folder}/poster.webp`);
const { width, height } = await sharp(still).metadata();
const wide = Math.min(1920, width);
await sharp(still)
  .resize(wide, Math.round((wide * 9) / 16), { fit: "cover" })
  .webp({ quality: 74, effort: 5 })
  .toFile(`${folder}/wide.webp`);
// The screen is 11.7 x 5.06 metres.
const strip = Math.min(height, Math.round((width * 5.06) / 11.7));
await sharp(still)
  .extract({
    left: 0,
    top: Math.round((height - strip) * Number(part)),
    width,
    height: strip,
  })
  .resize(1024, 443, { fit: "fill" })
  .webp({ quality: 80, effort: 5 })
  .toFile(`${folder}/screen.webp`);

/** Hues of both pictures, the strong ones count more. */
const hues = Array.from({ length: 24 }, () => [0, 0, 0, 0]);
for (const picture of [poster, still]) {
  const data = await sharp(picture)
    .resize(60, 60, { fit: "fill" })
    .removeAlpha()
    .toColourspace("srgb")
    .raw()
    .toBuffer();
  for (let i = 0; i < data.length; i += 3) {
    const [r, g, b] = data.subarray(i, i + 3);
    const most = Math.max(r, g, b);
    const chroma = most - Math.min(r, g, b);
    if (chroma < 40) continue;
    const hue =
      most === r
        ? ((g - b) / chroma + 6) % 6
        : most === g
          ? (b - r) / chroma + 2
          : (r - g) / chroma + 4;
    const weight = (chroma / 255) ** 1.5;
    [1, r, g, b].forEach(
      (value, k) => (hues[Math.floor(hue * 4) % 24][k] += value * weight),
    );
  }
}
const luminance = (rgb) =>
  rgb
    .map((c) => c / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
    .reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
console.log("Colours, the strongest first. Any of them works as `accent`:");
for (const [weight, ...sum] of hues.sort((a, b) => b[0] - a[0]).slice(0, 4)) {
  if (!weight) continue;
  let colour = sum.map((c) => c / weight);
  // As bright as it has to be for text on the dark page.
  const top = 245 / Math.max(...colour);
  colour = colour.map((c) => c * top);
  while (luminance(colour) < 0.27) colour = colour.map((c) => c + (255 - c) * 0.06);
  console.log(
    `  #${colour.map((c) => Math.round(c).toString(16).padStart(2, "0")).join("")}`,
  );
}
