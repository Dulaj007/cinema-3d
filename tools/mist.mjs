// Draws the mist that drifts over pictures: soft noise that repeats from left to right.
//   node tools/mist.mjs
import sharp from "sharp";

const [W, H] = [480, 134];
const lattice = (seed) => {
  const cells = Array.from({ length: 4096 }, (_, i) => {
    const s = Math.sin((i + 1) * 12.9898 + seed * 78.233) * 43758.5453;
    return s - Math.floor(s);
  });
  return (x, y, period) => cells[((((x % period) + period) % period) + y * 61) % 4096];
};
const smooth = (t) => t * t * (3 - 2 * t);
function noise(x, y, period, grid) {
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [u, v] = [smooth(x - i), smooth(y - j)];
  const mix = (a, b, t) => a + (b - a) * t;
  return mix(
    mix(grid(i, j, period), grid(i + 1, j, period), u),
    mix(grid(i, j + 1, period), grid(i + 1, j + 1, period), u),
    v,
  );
}

const grids = [1, 2, 3, 4, 5].map(lattice);
const data = Buffer.alloc(W * H * 4);
for (let y = 0; y < H; y++)
  for (let x = 0; x < W; x++) {
    let sum = 0;
    let weight = 0.5;
    grids.forEach((grid, o) => {
      const period = 3 * 2 ** o;
      sum += weight * noise((x / W) * period, (y / H) * 1.6 * 2 ** o, period, grid);
      weight /= 2;
    });
    const height = y / H;
    // Thick at the bottom, wisps at the top.
    const veil =
      Math.max(0, sum * 1.9 - 0.62 + (height - 0.55) * 0.75) *
      smooth(Math.min(1, height * 2.4));
    data.set(
      [226, 214, 224, Math.round(255 * Math.min(0.85, veil * 0.8))],
      (y * W + x) * 4,
    );
  }
await sharp(data, { raw: { width: W, height: H, channels: 4 } })
  .webp({ quality: 40, alphaQuality: 100 })
  .toFile("public/mist.webp");
