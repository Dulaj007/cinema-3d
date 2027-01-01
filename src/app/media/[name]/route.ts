import { findPicture } from "@/server/pictures";

/** Pictures from the admin panel. A new picture has a new address, so this one never changes. */
export async function GET(_: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  const picture = /^[a-f0-9]{24}\.(webp|jpg|png)$/.test(name)
    ? await findPicture(name)
    : undefined;
  if (!picture) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(picture.data), {
    headers: {
      "Content-Type": picture.type,
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
