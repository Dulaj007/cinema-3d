/**
 * A QR code of one fixed size (version 3, 29 x 29, up to 53 characters). A ticket needs no
 * other, and that keeps a whole library out of the download.
 */
const SIZE = 29;
const DATA = 55;
const REPAIR = 15;
/** Error correction L and mask 0, with the check bits of the standard. */
const FORMAT = "111011111000100";

const exp = new Uint8Array(510);
const log = new Uint8Array(256);
for (let i = 0, x = 1; i < 255; i++) {
  exp[i] = exp[i + 255] = x;
  log[x] = i;
  x = (x << 1) ^ (x & 128 ? 0x11d : 0);
}
const times = (a: number, b: number) => (a && b ? exp[log[a] + log[b]] : 0);

function codewords(text: string): number[] {
  const bytes = [...new TextEncoder().encode(text)].slice(0, 53);
  const bits =
    [0b0100, bytes.length, ...bytes]
      .map((value, i) => value.toString(2).padStart(i ? 8 : 4, "0"))
      .join("") + "0000";
  const data = Array.from({ length: Math.ceil(bits.length / 8) }, (_, i) =>
    parseInt(bits.slice(i * 8, i * 8 + 8).padEnd(8, "0"), 2),
  ).slice(0, DATA);
  for (let pad = 0xec; data.length < DATA; pad ^= 0xec ^ 0x11) data.push(pad);
  let generator = [1];
  for (let i = 0; i < REPAIR; i++)
    generator = [...generator, 0].map((c, k) => c ^ times(generator[k - 1] ?? 0, exp[i]));
  const rest = [...data, ...Array<number>(REPAIR).fill(0)];
  for (let i = 0; i < DATA; i++) {
    const lead = rest[i];
    generator.forEach((g, k) => (rest[i + k] ^= times(g, lead)));
  }
  return [...data, ...rest.slice(DATA)];
}

/** Rows of dark (true) and light (false) squares. */
export function qr(text: string): boolean[][] {
  const grid: (boolean | null)[][] = Array.from({ length: SIZE }, () =>
    Array(SIZE).fill(null),
  );
  const square = (
    top: number,
    left: number,
    reach: number,
    dark: (ring: number) => boolean,
  ) => {
    for (let r = -reach; r <= reach; r++)
      for (let c = -reach; c <= reach; c++)
        if (grid[top + r]?.[left + c] !== undefined)
          grid[top + r][left + c] = dark(Math.max(Math.abs(r), Math.abs(c)));
  };
  for (const [r, c] of [
    [3, 3],
    [3, SIZE - 4],
    [SIZE - 4, 3],
  ])
    square(r, c, 4, (ring) => ring !== 2 && ring !== 4);
  square(22, 22, 2, (ring) => ring !== 1);
  for (let i = 8; i < SIZE - 8; i++) grid[6][i] = grid[i][6] = i % 2 === 0;
  for (let i = 0; i < 15; i++) {
    const dark = FORMAT[i] === "1";
    grid[8][i < 6 ? i : i < 8 ? i + 1 : SIZE - 15 + i] = dark;
    grid[i < 7 ? SIZE - 1 - i : i < 9 ? 15 - i : 14 - i][8] = dark;
    if (i === 7) grid[8][SIZE - 8] = dark;
  }
  grid[SIZE - 8][8] = true;

  const bits = codewords(text).flatMap((word) =>
    Array.from({ length: 8 }, (_, i) => (word >> (7 - i)) & 1),
  );
  let next = 0;
  for (let right = SIZE - 1, up = true; right > 0; right -= 2, up = !up) {
    if (right === 6) right--;
    for (let i = 0; i < SIZE; i++) {
      const row = up ? SIZE - 1 - i : i;
      for (const column of [right, right - 1])
        if (grid[row][column] === null)
          grid[row][column] = Boolean(
            (bits[next++] ?? 0) ^ ((row + column) % 2 === 0 ? 1 : 0),
          );
    }
  }
  return grid as boolean[][];
}

/** One line of SVG for all dark squares. */
export const qrPath = (text: string) =>
  qr(text)
    .flatMap((row, y) => row.map((dark, x) => (dark ? `M${x} ${y}h1v1h-1z` : "")))
    .join("");
export { SIZE as QR_SIZE };
