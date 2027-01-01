import type { ReactNode } from "react";
import { Consent } from "@/components/consent";
import { Footer } from "@/components/footer";
import { Header, PreviewNote } from "@/components/header";
import { TabBar } from "@/components/nav";
import { QuickBook } from "@/components/quick-book";
import { getSite } from "@/server/site";

export default async function SiteLayout({ children }: { children: ReactNode }) {
  const { notice } = (await getSite()).home;
  return (
    <>
      <PreviewNote />
      {notice && (
        <p className="bg-glow text-night px-4 py-2.5 text-center text-[15px] font-semibold">
          {notice}
        </p>
      )}
      <Header />
      <main id="main" className="flex-1">
        {children}
      </main>
      <Footer />
      <TabBar />
      <QuickBook />
      <Consent />
    </>
  );
}
