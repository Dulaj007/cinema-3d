// Prints the paper for the models of art/food.py: bucket, cup, tray, ticket and a slice of lemon.
//   node art/paper.mjs
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const out = (name) => fileURLToPath(new URL(`./paper/${name}.png`, import.meta.url));
const print = (name, width, height, drawing) =>
  sharp(
    Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
        <defs>
          <linearGradient id="sun" x1="0" y1="0" x2="0.35" y2="1"><stop offset="0" stop-color="#ffd98a"/><stop offset="0.5" stop-color="#ff8a3d"/><stop offset="1" stop-color="#e8336b"/></linearGradient>
          <linearGradient id="dusk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a0f2c"/><stop offset="0.38" stop-color="#8c1f52"/><stop offset="0.7" stop-color="#f0603f"/><stop offset="1" stop-color="#ffb765"/></linearGradient>
          <mask id="lines"><rect width="64" height="64" fill="#fff"/><rect x="0" y="35" width="42" height="3.6" rx="1.8" fill="#000"/><rect x="20" y="43.2" width="44" height="4.4" rx="2.2" fill="#000"/><rect x="0" y="51.8" width="50" height="5.4" rx="2.7" fill="#000"/></mask>
        </defs>${drawing}</svg>`,
    ),
  )
    .png()
    .toFile(out(name));

/** A round patch on the bucket. The bucket is narrower below, so the print is wider there. */
const patch = (x, y, radius) =>
  `<polygon fill="#140d17" points="${Array.from({ length: 90 }, (_, i) => {
    const angle = (i / 90) * Math.PI * 2;
    const down = y + Math.sin(angle) * radius;
    const wide = 0.87 / (1 - (down / 1400) * 0.26);
    return `${x + Math.cos(angle) * radius * wide},${down}`;
  }).join(" ")}"/>`;
/** The sign of the site. */
const sign = (x, y, size, back = "#140d17") =>
  `<circle cx="${x}" cy="${y}" r="${size * 0.62}" fill="${back}"/><g transform="translate(${x - size / 2} ${y - size / 2}) scale(${size / 64})"><circle cx="32" cy="32" r="23" fill="url(#sun)" mask="url(#lines)"/></g>`;
const stripes = (width, height, count, a, b) =>
  Array.from(
    { length: count },
    (_, i) =>
      `<rect x="${(i * width) / count}" width="${width / count + 1}" height="${height}" fill="${i % 2 ? a : b}"/>`,
  ).join("");
/** Hills like the ones at the end of every page. */
const hills = (width, height, top, colour, seed) => {
  const points = Array.from({ length: 65 }, (_, i) => {
    const t = (i / 64) * Math.PI * 2;
    const y =
      Math.sin(t * 3 + seed) * 0.5 +
      Math.sin(t * 7 + seed * 2.3) * 0.28 +
      Math.sin(t * 13 + seed * 5) * 0.14;
    return `${(i / 64) * width},${top + y * height * 0.07}`;
  });
  return `<polygon points="0,${height} ${points.join(" ")} ${width},${height}" fill="${colour}"/>`;
};

await Promise.all([
  print(
    "bucket",
    4096,
    1400,
    stripes(4096, 1400, 22, "#e4472f", "#f7ead6") +
      [0, 1, 2, 3]
        .map(
          (i) => patch(512 + i * 1024, 690, 330) + sign(512 + i * 1024, 690, 540, "none"),
        )
        .join(""),
  ),
  print(
    "cup",
    2048,
    1100,
    `<rect width="2048" height="1100" fill="url(#dusk)"/>` +
      [0, 1]
        .map((i) => `<circle cx="${512 + i * 1024}" cy="640" r="170" fill="#ffe2a6"/>`)
        .join("") +
      hills(2048, 1100, 700, "#a62a4f", 1) +
      hills(2048, 1100, 810, "#64183f", 3) +
      hills(2048, 1100, 930, "#2a0f2c", 5),
  ),
  print("tray", 2048, 512, stripes(2048, 512, 26, "#e4472f", "#f7ead6")),
  print(
    "straw",
    256,
    1024,
    `<rect width="256" height="1024" fill="#fff4e4"/>` +
      Array.from(
        { length: 14 },
        (_, i) =>
          `<polygon points="0,${i * 80 + 40} 256,${i * 80 - 40} 256,${i * 80} 0,${i * 80 + 80}" fill="#ff6a3c"/>`,
      ).join(""),
  ),
  print(
    "ticket",
    1600,
    720,
    `<rect width="1600" height="720" fill="#f6eadb"/><rect width="1600" height="720" fill="url(#dusk)" transform="translate(0 0) scale(0.72 1)"/>` +
      hills(1152, 720, 500, "#64183f", 2) +
      hills(1152, 720, 590, "#2a0f2c", 4) +
      sign(330, 330, 380, "#00000000") +
      `<g font-family="Bricolage Grotesque, Arial Black, Arial" font-weight="800" fill="#fff4e4"><text x="560" y="330" font-size="150" letter-spacing="-5">ADMIT</text><text x="560" y="480" font-size="150" letter-spacing="-5">ONE</text></g>` +
      Array.from(
        { length: 18 },
        (_, i) => `<circle cx="1152" cy="${20 + i * 40}" r="7" fill="#b9a793"/>`,
      ).join("") +
      `<g transform="rotate(90 1380 360)" font-family="Bricolage Grotesque, Arial Black, Arial" font-weight="800" fill="#2a0f2c" text-anchor="middle"><text x="1380" y="350" font-size="96">ROW F</text><text x="1380" y="450" font-size="96">SEAT 12</text></g>`,
  ),
  print(
    "lemon",
    512,
    512,
    `<circle cx="256" cy="256" r="254" fill="#f2b705"/><circle cx="256" cy="256" r="232" fill="#fff6d0"/>` +
      Array.from(
        { length: 9 },
        (_, i) =>
          `<path transform="rotate(${i * 40} 256 256)" d="M256 238 L196 66 Q256 34 316 66 Z" fill="#ffd94a" stroke="#ffe98c" stroke-width="5" stroke-linejoin="round"/>`,
      ).join(""),
  ),
]);
