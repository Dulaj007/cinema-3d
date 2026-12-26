import type { Metadata } from "next";
import { TextPage } from "@/components/text-page";
import { PREVIEW, cinema } from "@/data/cinema";

export const metadata: Metadata = {
  title: "Terms",
  description:
    "What this site is, how close the 3D hall is to the real one, and who the pictures belong to.",
  alternates: { canonical: "/terms" },
};

export default function Page() {
  return (
    <TextPage title="Terms">
      {PREVIEW && (
        <>
          <h2>This is a preview</h2>
          <p>
            The site shows what online booking for {cinema.name} could look like. It is a
            proposal and not the official site of the cinema. Show times and taken seats
            are samples, tickets are not valid for entry, and nothing is sold. For real
            tickets call <a href={cinema.phone.href}>{cinema.phone.label}</a>.
          </p>
        </>
      )}
      <h2>The hall in 3D</h2>
      <p>
        The model follows the real hall as closely as a photograph allows. Colours, light
        and the people in front of you will differ.
      </p>
      <h2>Films and pictures</h2>
      <p>
        Titles, posters and stills belong to their studios and distributors. The pictures
        come from The Movie Database (TMDB). This site is not endorsed or certified by
        TMDB.
      </p>
    </TextPage>
  );
}
