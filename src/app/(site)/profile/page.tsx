import type { Metadata } from "next";
import { Profile } from "@/components/profile";
import { rightNow } from "@/lib/time";
import { getFilms, getWeek } from "@/server/programme";

export const metadata: Metadata = {
  title: "Profile",
  description: "Your tickets, the films you saved for later and the ones you have seen.",
  robots: { index: false },
};

export const revalidate = 600;

export default async function Page() {
  const [films, week] = await Promise.all([getFilms(), getWeek(rightNow())]);
  const playing = new Set(week.flatMap(({ shows }) => shows.map(({ film }) => film)));
  return (
    <div className="wrap pt-8 md:pt-16">
      <Profile films={films} playing={[...playing]} />
    </div>
  );
}
