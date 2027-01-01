import "server-only";
import { createHash } from "node:crypto";
import { eq } from "drizzle-orm";
import sharp from "sharp";
import { db } from "@/db";
import { media } from "@/db/schema";

/** Larger files are made smaller in the browser before they are sent, see admin/picture.tsx. */
const LARGEST = 4 * 1024 * 1024;
/** No picture needs more pixels, and a small file can claim to have billions. */
const open = (data: Uint8Array) => sharp(data, { limitInputPixels: 50_000_000 });

/** Keeps a picture and gives back its address. */
async function keep(data: Buffer, type: "webp" | "jpeg" | "png") {
  const id = createHash("sha256").update(data).digest("hex").slice(0, 24);
  await (
    await db()
  )
    .insert(media)
    .values({ id, type: `image/${type}`, data })
    .onConflictDoNothing();
  return `/media/${id}.${type === "jpeg" ? "jpg" : type}`;
}

export async function findPicture(name: string) {
  const [row] = await (
    await db()
  )
    .select()
    .from(media)
    .where(eq(media.id, name.split(".")[0]));
  return row;
}

/** The content of an upload, or undefined when it is not a picture. */
export async function readPicture(file: File | undefined) {
  if (!file || file.size > LARGEST) return undefined;
  const data = new Uint8Array(await file.arrayBuffer());
  const facts = await open(data)
    .metadata()
    .catch(() => undefined);
  return facts?.width ? data : undefined;
}

export const savePoster = async (data: Uint8Array) =>
  keep(
    await open(data)
      .rotate()
      .resize(720, 1080, { fit: "cover", position: "top" })
      .webp({ quality: 78 })
      .toBuffer(),
    "webp",
  );

/** The still, the strip of it that goes on the screen of the hall, and the one for chats. */
export async function saveStill(data: Uint8Array) {
  const still = await open(data)
    .rotate()
    .resize(1920, 1080, { fit: "cover", withoutEnlargement: false })
    .toBuffer();
  const [wide, screen, og] = await Promise.all([
    sharp(still).webp({ quality: 74 }).toBuffer(),
    // The screen is 2.31 times as wide as high, and faces are in the upper half.
    sharp(still)
      .extract({ left: 0, top: 100, width: 1920, height: 831 })
      .resize(1024, 443, { fit: "fill" })
      .webp({ quality: 80 })
      .toBuffer(),
    sharp(still).resize(1200, 630).jpeg({ quality: 82 }).toBuffer(),
  ]);
  return {
    wide: await keep(wide, "webp"),
    screen: await keep(screen, "webp"),
    og: await keep(og, "jpeg"),
  };
}

/** Any other picture, not larger than a box. */
export const savePhoto = async (data: Uint8Array, width: number, height: number) =>
  keep(
    await open(data)
      .rotate()
      .resize(width, height, { fit: "cover" })
      .webp({ quality: 78 })
      .toBuffer(),
    "webp",
  );

export const savePreview = async (data: Uint8Array) =>
  keep(
    await open(data).rotate().resize(1200, 630).jpeg({ quality: 84 }).toBuffer(),
    "jpeg",
  );

/** Signs keep their transparent parts. Drawings become pixels, so no script hides in them. */
export const saveSign = async (data: Uint8Array, width: number, height: number) =>
  keep(
    await open(data)
      .resize(width, height, {
        fit: width === height ? "contain" : "inside",
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      })
      .png({ compressionLevel: 9 })
      .toBuffer(),
    "png",
  );

/** The strongest colour of some pictures, as bright as text on the dark page has to be. */
export async function accentOf(...pictures: Uint8Array[]) {
  const hues = Array.from({ length: 24 }, () => [0, 0, 0, 0]);
  for (const picture of pictures) {
    const pixels = await open(picture)
      .resize(60, 60, { fit: "fill" })
      .removeAlpha()
      .toColourspace("srgb")
      .raw()
      .toBuffer();
    for (let i = 0; i < pixels.length; i += 3) {
      const [r, g, b] = pixels.subarray(i, i + 3);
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
      [1, r, g, b].forEach((value, k) => {
        hues[Math.floor(hue * 4) % 24][k] += value * weight;
      });
    }
  }
  const [weight, ...sum] = hues.sort((a, b) => b[0] - a[0])[0];
  if (!weight) return "#ff8f45";
  let colour = sum.map((c) => c / weight);
  const top = 245 / Math.max(...colour);
  colour = colour.map((c) => c * top);
  while (luminance(colour) < 0.27) colour = colour.map((c) => c + (255 - c) * 0.06);
  return `#${colour.map((c) => Math.round(c).toString(16).padStart(2, "0")).join("")}`;
}

const luminance = (rgb: number[]) =>
  rgb
    .map((c) => c / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
    .reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
