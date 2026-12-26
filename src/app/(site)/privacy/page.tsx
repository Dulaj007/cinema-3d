import type { Metadata } from "next";
import { TextPage } from "@/components/text-page";
import { PREVIEW, cinema } from "@/data/cinema";

export const metadata: Metadata = {
  title: "Privacy",
  description:
    "What this site keeps about you: your tickets, on your own phone, and nothing else.",
  alternates: { canonical: "/privacy" },
};

export default function Page() {
  return (
    <TextPage title="Privacy">
      <p>This site has no cookies, no advertising and no tracking.</p>
      <h2>Your tickets</h2>
      <p>
        A ticket is saved on your phone and nowhere else: the film, the time, your seats
        and the name you typed. You can remove it at any time under “My tickets”. The
        mobile number is checked for typing mistakes and then forgotten.
      </p>
      <h2>The server</h2>
      <p>
        Like every website, the server that sends you these pages sees your internet
        address for a short time. It is run by Vercel.
      </p>
      <h2>Links</h2>
      <p>
        Google Maps, WhatsApp, YouTube and the social networks have rules of their own.
        They learn about you only when you tap their link.
      </p>
      <p>
        Questions:{" "}
        {PREVIEW ? (
          <a href="https://github.com/Dulaj007/misty-lite-cinema/issues">
            the developer of this preview
          </a>
        ) : (
          <a href={`mailto:${cinema.chain.email}`}>{cinema.chain.email}</a>
        )}
      </p>
    </TextPage>
  );
}
