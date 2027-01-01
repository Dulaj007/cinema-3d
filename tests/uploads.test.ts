import sharp from "sharp";
import { describe, expect, it } from "vitest";
import {
  accentOf,
  findPicture,
  readPicture,
  savePoster,
  saveSign,
  saveStill,
} from "@/server/pictures";

const plain = (width: number, height: number, background: string) =>
  sharp({ create: { width, height, channels: 3, background } })
    .png()
    .toBuffer();
const sizeOf = async (address: string) => {
  const row = await findPicture(address.split("/").pop()!);
  const { width, height, format } = await sharp(row!.data).metadata();
  return { width, height, format };
};

describe("uploads", () => {
  it("brings every picture into its size", async () => {
    const still = await saveStill(await plain(1600, 1200, "#206090"));
    expect(await sizeOf(still.wide)).toEqual({
      width: 1920,
      height: 1080,
      format: "webp",
    });
    expect(await sizeOf(still.screen)).toMatchObject({ width: 1024, height: 443 });
    expect(await sizeOf(still.og)).toMatchObject({ width: 1200, height: 630 });
    expect(await sizeOf(await savePoster(await plain(500, 900, "#902020")))).toEqual({
      width: 720,
      height: 1080,
      format: "webp",
    });
  });

  it("keeps the same picture only once", async () => {
    const poster = await plain(400, 600, "#123456");
    expect(await savePoster(poster)).toBe(await savePoster(poster));
  });

  it("turns a drawing into pixels, so that no script comes along", async () => {
    const drawing = new TextEncoder().encode(
      `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><script>alert(1)</script><circle cx="20" cy="20" r="20" fill="red"/></svg>`,
    );
    const address = await saveSign(drawing, 512, 512);
    expect(address).toMatch(/^\/media\/[0-9a-f]{24}\.png$/);
    expect(await sizeOf(address)).toEqual({ width: 512, height: 512, format: "png" });
  });

  it("refuses what is not a picture, and what is too large", async () => {
    expect(await readPicture(new File(["hello"], "a.png"))).toBeUndefined();
    expect(
      await readPicture(new File([new Uint8Array(4 * 1024 * 1024 + 1)], "b.png")),
    ).toBeUndefined();
    expect(
      await readPicture(new File([new Uint8Array(await plain(10, 10, "#fff"))], "c.png")),
    ).toBeDefined();
  });

  it("finds a colour that can be read on the dark page", async () => {
    const accent = await accentOf(await plain(50, 50, "#101860"));
    const [red, green, blue] = accent
      .match(/[0-9a-f]{2}/gi)!
      .map((part) => parseInt(part, 16));
    expect(blue).toBeGreaterThan(red);
    expect(Math.max(red, green, blue)).toBeGreaterThan(150);
    expect(await accentOf(await plain(50, 50, "#777777"))).toMatch(/^#[0-9a-f]{6}$/);
  });
});
