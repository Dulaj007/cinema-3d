import type { Metadata } from "next";
import { TextPage, Words } from "@/components/text-page";
import { getSite } from "@/server/site";

export const metadata: Metadata = {
  title: "Privacy",
  description: "What this site keeps about you, where, and how you get rid of it.",
  alternates: { canonical: "/privacy" },
};

export default async function Page() {
  const { pages } = await getSite();
  return (
    <TextPage title="Privacy">
      <Words text={pages.privacy} />
    </TextPage>
  );
}
