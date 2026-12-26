import type { ReactNode } from "react";
import { Footer } from "@/components/footer";
import { Header, PreviewNote } from "@/components/header";
import { TabBar } from "@/components/nav";

export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <PreviewNote />
      <Header />
      <main id="main" className="flex-1">
        {children}
      </main>
      <Footer />
      <TabBar />
    </>
  );
}
