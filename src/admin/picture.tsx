"use client";

import { ImagePlus, Trash2 } from "lucide-react";
import { useId, useRef, useState } from "react";

/** A phone takes photos of ten megabytes. This sends what the site needs and no more. */
async function shrink(file: File, most: number): Promise<File> {
  if (file.type === "image/svg+xml") return file;
  const picture = await createImageBitmap(file);
  const scale = Math.min(1, most / Math.max(picture.width, picture.height));
  if (scale === 1 && file.size < 1_500_000) return file;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(picture.width * scale);
  canvas.height = Math.round(picture.height * scale);
  canvas.getContext("2d")!.drawImage(picture, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((done) =>
    canvas.toBlob(done, "image/webp", 0.9),
  );
  return blob ? new File([blob], "picture.webp", { type: blob.type }) : file;
}

/** Choose a picture, see it, take it away again. Drop one on it, or tap. */
export function PictureField({
  name,
  label,
  hint,
  value = "",
  ratio,
  most = 2200,
  contain,
  className = "",
}: {
  name: string;
  label: string;
  hint?: string;
  /** Address of the picture that is there now. */
  value?: string;
  /** Width by height, "2 / 3". */
  ratio: string;
  /** Longest side that is sent. */
  most?: number;
  /** Shows the whole picture, for signs. */
  contain?: boolean;
  className?: string;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [shown, setShown] = useState(value);
  const [wrong, setWrong] = useState("");

  async function take(file?: File) {
    if (!file) return;
    try {
      const small = await shrink(file, most);
      const list = new DataTransfer();
      list.items.add(small);
      input.current!.files = list.files;
      setShown(URL.createObjectURL(small));
      setWrong("");
    } catch {
      input.current!.value = "";
      setWrong("This file is not a picture that a browser can read.");
    }
  }

  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-[15px] font-medium">
        {label}
      </label>
      <div
        className="bg-night border-strong focus-within:outline-glow relative w-full overflow-hidden rounded-xl border border-dashed focus-within:outline-2"
        style={{ aspectRatio: ratio }}
      >
        {shown ? (
          // eslint-disable-next-line @next/next/no-img-element -- may be a file that is not sent yet
          <img
            src={shown}
            alt=""
            className={`absolute inset-0 size-full ${contain ? "object-contain p-3" : "object-cover"}`}
          />
        ) : (
          <span className="text-faint absolute inset-0 grid place-content-center justify-items-center gap-2 text-[14px]">
            <ImagePlus className="size-7" strokeWidth={1.6} aria-hidden /> Choose
          </span>
        )}
        <input
          ref={input}
          id={id}
          name={name}
          type="file"
          accept="image/*"
          onChange={(event) => take(event.target.files?.[0])}
          className="absolute inset-0 cursor-pointer opacity-0"
        />
        {/* Tells the server what to keep: the old address, or nothing. */}
        <input
          type="hidden"
          name={`${name}-now`}
          value={shown.startsWith("blob:") ? "" : shown}
        />
        {shown && (
          <button
            type="button"
            aria-label={`Take away: ${label}`}
            onClick={() => {
              input.current!.value = "";
              setShown("");
            }}
            className="bg-night/80 absolute top-2 right-2 grid size-10 place-content-center rounded-full"
          >
            <Trash2 className="size-[18px]" />
          </button>
        )}
      </div>
      {(wrong || hint) && (
        <p
          className={`mt-1.5 text-[14px] leading-snug ${wrong ? "text-[#ff8ba5]" : "text-faint"}`}
        >
          {wrong || hint}
        </p>
      )}
    </div>
  );
}
