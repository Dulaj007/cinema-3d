import type { MetadataRoute } from "next";
import { cinema } from "@/data/cinema";

/** For people who put the cinema on their home screen. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${cinema.short} Cinema ${cinema.town}`,
    short_name: cinema.short,
    description: `Times, seats and tickets for ${cinema.name}.`,
    start_url: "/",
    display: "standalone",
    background_color: "#0c0a0f",
    theme_color: "#0c0a0f",
    icons: [
      { src: "/icons/192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/512.png", sizes: "512x512", type: "image/png" },
      {
        src: "/icons/maskable.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      { name: "Times", url: "/schedule" },
      { name: "My tickets", url: "/tickets" },
    ],
  };
}
