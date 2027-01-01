import type { Metadata } from "next";
import { Fresh } from "@/components/fresh";
import { Heading } from "@/components/sections";
import { Timetable } from "@/components/timetable";
import { rightNow } from "@/lib/time";
import { getFilms, getWeek } from "@/server/programme";
import { getSite } from "@/server/site";

export const revalidate = 600;

export async function generateMetadata(): Promise<Metadata> {
  const { name, state } = await getSite();
  return {
    title: "Times and tickets",
    description: `All show times at ${name.name} for the next seven days. Tap a time to choose your seat.`,
    alternates: { canonical: "/schedule" },
    // Sample times must not turn up in a search for real ones.
    ...(state.sample && { robots: { index: false, follow: true } }),
  };
}

export default async function Page() {
  const now = rightNow();
  const [films, week] = await Promise.all([getFilms(), getWeek(now)]);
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
