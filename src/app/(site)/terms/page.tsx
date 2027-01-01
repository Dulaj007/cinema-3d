import type { Metadata } from "next";
import { TextPage, Words } from "@/components/text-page";
import { getSite } from "@/server/site";

export const metadata: Metadata = {
  title: "Terms",
  description:
    "Rules for tickets, how close the 3D hall is to the real one, and who the pictures belong to.",
  alternates: { canonical: "/terms" },
};

export default async function Page() {
  const { pages, state } = await getSite();
  return (
    <TextPage title="Terms">
      {state.sample && (
        <>
          <h2>This is a demo</h2>
          <p>
            The site shows a product for cinemas and is not the official site of any of
            them. Show times and taken seats are samples, tickets are not valid for entry,
            and nothing is sold. For real tickets please call the cinema.
          </p>
        </>
      )}
      <Words text={pages.terms} />
    </TextPage>
  );
}
