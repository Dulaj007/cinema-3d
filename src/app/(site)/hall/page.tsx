import type { Metadata } from "next";
import { Equipment, Halls } from "@/components/hall-tour";
import { Heading } from "@/components/sections";
import { rightNow } from "@/lib/time";
import { getFilms, getWeek } from "@/server/programme";
import { getSite } from "@/server/site";

export const revalidate = 3600;

export async function generateMetadata(): Promise<Metadata> {
  const { name } = await getSite();
  return {
    title: "The hall in 3D: try every seat",
    description: `Look at the screen of ${name.name} from any seat. The halls in 3D, in their real size, with every row and every couple box.`,
    alternates: { canonical: "/hall" },
    openGraph: {
      title: `The halls of ${name.name} in 3D`,
      images: [
        {
          url: "/og.jpg",
          width: 1200,
          height: 630,
          alt: "The hall with red lights, plum seats and the big screen",
        },
      ],
    },
  };
}

export default async function Page() {
  const [films, week] = await Promise.all([getFilms(), getWeek(rightNow())]);
  const first = week.flatMap(({ shows }) => shows)[0]?.film;
  const film = films.find(({ slug }) => slug === first) ?? films[0];
  return (
    <div className="wrap pt-10 md:pt-16">
      <Heading as="h1" title="Try every seat.">
        Tap one and look around. The hall has the real size, the real rows and the real
        couple boxes.
      </Heading>
      <div className="mt-7">{film && <Halls film={film} />}</div>
      <Equipment />
    </div>
  );
}
