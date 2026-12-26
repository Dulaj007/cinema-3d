import { AirVent, Glasses, Projector, Speaker } from "lucide-react";
import type { Metadata } from "next";
import { HallTour } from "@/components/hall-tour";
import { Heading } from "@/components/sections";
import { cinema } from "@/data/cinema";
import { playingOn } from "@/lib/shows";
import { dayAt, rightNow } from "@/lib/time";

export const revalidate = 3600;
export const metadata: Metadata = {
  title: "The hall in 3D: 210 seats, one screen",
  description: `Look at the screen of ${cinema.name} from any of its 210 seats. The hall in 3D, measured seat by seat, with 14 couple boxes.`,
  alternates: { canonical: "/hall" },
  openGraph: {
    title: `The hall of ${cinema.short} in 3D`,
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

const icons = [Projector, Speaker, Glasses, AirVent];

export default function Page() {
  const film = playingOn(dayAt(rightNow()))[0];
  return (
    <div className="wrap pt-10 md:pt-16">
      <Heading as="h1" title="Try every seat.">
        Tap one and look around. The hall has the real size, the real rows and the real
        couple boxes.
      </Heading>
      <div className="mt-7">
        <HallTour film={film} />
      </div>
      <ul className="border-line mt-14 grid grid-cols-2 gap-x-6 gap-y-8 border-t pt-10 md:mt-20 md:grid-cols-4">
        {cinema.equipment.map((name, i) => {
          const Icon = icons[i];
          return (
            <li key={name}>
              <Icon className="text-ember size-8" strokeWidth={1.5} aria-hidden />
              <span className="font-display mt-3 block text-xl font-semibold">
                {name}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
