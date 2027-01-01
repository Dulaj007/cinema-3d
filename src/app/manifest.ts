import type { MetadataRoute } from "next";
import { getSite } from "@/server/site";

/** For people who put the cinema on their home screen. */
export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const { name, search } = await getSite();
  return {
    name: name.name,
    short_name: name.name,
    description: search.description,
    start_url: "/",
    display: "standalone",
    background_color: "#0c0a0f",
    theme_color: "#0c0a0f",
    icons: name.icon
      ? [{ src: name.icon, sizes: "512x512", type: "image/png" }]
      : [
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
