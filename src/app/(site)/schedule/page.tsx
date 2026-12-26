import type { Metadata } from "next";
import { Fresh } from "@/components/fresh";
import { Heading } from "@/components/sections";
import { Timetable } from "@/components/timetable";
import { PREVIEW, cinema } from "@/data/cinema";
import { filmBySlug, type Film } from "@/data/films";
import { programme } from "@/lib/shows";
import { rightNow } from "@/lib/time";

export const revalidate = 600;
export const metadata: Metadata = {
  title: "Times and tickets",
  description: `All show times at ${cinema.name} in ${cinema.town} for the next seven days. Tap a time to choose your seat.`,
  alternates: { canonical: "/schedule" },
  // Sample times must not turn up in a search for real ones.
  ...(PREVIEW && { robots: { index: false, follow: true } }),
};

export default function Page() {
  const now = rightNow();
  const week = programme(now);
  const films = [
    ...new Set(week.flatMap((entry) => entry.shows.map((show) => show.film))),
  ].map((slug) => filmBySlug(slug) as Film);
  return (
    <div className="wrap pt-10 md:pt-16">
      <Fresh built={now} />
      <Heading as="h1" title="What time suits you?" />
      <div className="mt-6">
        <Timetable week={week} films={films} now={now} />
      </div>
    </div>
  );
}
