import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Inter } from "next/font/google";
import type { ReactNode } from "react";
import { SiteProvider } from "@/components/site";
import { getMenu, getOffers } from "@/server/extras";
import { hasGoogle } from "@/server/google";
import { getCinemas, getSite } from "@/server/site";
import { SITE_URL } from "@/server/url";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const bricolage = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin"],
});

export async function generateMetadata(): Promise<Metadata> {
  const { name, search } = await getSite();
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: search.title, template: `%s | ${name.name}` },
    description: search.description,
    applicationName: name.name,
    openGraph: {
      type: "website",
      siteName: name.name,
      locale: "en_LK",
      title: search.title,
      description: search.description,
      images: [
        {
          url: search.picture || "/og.jpg",
          width: 1200,
          height: 630,
          alt: "The hall of the cinema with a big screen",
        },
      ],
    },
    twitter: { card: "summary_large_image" },
    robots: { index: true, follow: true, "max-image-preview": "large" },
    appleWebApp: { title: name.name },
    icons: name.icon
      ? { icon: name.icon, apple: name.icon }
      : {
          icon: [
            { url: "/icons/icon.svg", type: "image/svg+xml" },
            { url: "/favicon.ico", sizes: "32x32" },
          ],
          apple: "/icons/apple.png",
        },
  };
}

export const viewport: Viewport = {
  themeColor: "#0c0a0f",
  colorScheme: "dark",
  viewportFit: "cover",
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const [{ name, state, sales }, cinemas, menu, offers] = await Promise.all([
    getSite(),
    getCinemas(),
    getMenu(),
    getOffers(),
  ]);
  return (
    <html lang="en" className={`${inter.variable} ${bricolage.variable}`}>
      <body className="flex min-h-dvh flex-col">
        <a
          href="#main"
          className="cta fixed top-2 left-2 z-[100] -translate-y-24 focus:translate-y-0"
        >
          Skip to the content
        </a>
        <SiteProvider
          value={{
            name: name.name,
            logo: name.logo,
            sample: state.sample,
            sales,
            google: hasGoogle(),
            food: menu.length + offers.length > 0,
            cinemas,
          }}
        >
          {children}
        </SiteProvider>
      </body>
    </html>
  );
}
