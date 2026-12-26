import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Inter } from "next/font/google";
import type { ReactNode } from "react";
import { SITE_URL, cinema } from "@/data/cinema";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const bricolage = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin"],
});

const title = `${cinema.short} Cinema, ${cinema.town}: times, tickets and seats`;
const description = `What is on at ${cinema.name} in ${cinema.town}. See the times, look at the screen from your seat in 3D and pick your places on your phone.`;

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: title, template: `%s | ${cinema.short} ${cinema.town}` },
  description,
  applicationName: cinema.short,
  openGraph: {
    type: "website",
    siteName: cinema.name,
    locale: "en_LK",
    title,
    description,
    images: [
      {
        url: "/og.jpg",
        width: 1200,
        height: 630,
        alt: "The hall of the cinema with red lights, plum seats and a big screen",
      },
    ],
  },
  twitter: { card: "summary_large_image" },
  robots: { index: true, follow: true, "max-image-preview": "large" },
  appleWebApp: { title: cinema.short },
};

export const viewport: Viewport = {
  themeColor: "#0c0a0f",
  colorScheme: "dark",
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${bricolage.variable}`}>
      <body className="flex min-h-dvh flex-col">
        <a
          href="#main"
          className="cta fixed top-2 left-2 z-[100] -translate-y-24 focus:translate-y-0"
        >
          Skip to the content
        </a>
        {children}
      </body>
    </html>
  );
}
