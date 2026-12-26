import type { Metadata } from "next";
import { HallViews } from "@/components/hall-views";
import { Fresh } from "@/components/fresh";
import { Hero, type Slide } from "@/components/hero";
import { NowShowing } from "@/components/now-showing";
import { Coming, GettingHere, Heading, Prices } from "@/components/sections";
import { cinema } from "@/data/cinema";
import { filmBySlug, type Film } from "@/data/films";
import { cinemaFacts, JsonLd } from "@/lib/seo";
import { comingAfter, isOver, programme } from "@/lib/shows";
import { rightNow } from "@/lib/time";

// Fresh every ten minutes. The browser hides shows that have started in between.
export const revalidate = 600;
export const metadata: Metadata = { alternates: { canonical: "/" } };

export default function Home() {
  const now = rightNow();
  const week = programme(now);
  const shows = week.flatMap((entry) => entry.shows).filter((show) => !isOver(show, now));
  // The newest film is the one that most people come for.
  const films = [...new Set(shows.map((show) => show.film))]
    .map((slug) => filmBySlug(slug) as Film)
    .sort(
      (a, b) =>
        Number(a.release > week[0].day) - Number(b.release > week[0].day) ||
        b.release.localeCompare(a.release),
    );
  const coming = comingAfter(week[0].day);
  const slides: Slide[] = films.slice(0, 4).map((film) => ({
    film,
    shows: shows.filter((show) => show.film === film.slug).slice(0, 6),
  }));

  return (
    <>
      <Fresh built={now} />
      <JsonLd data={cinemaFacts()} />
      <Hero slides={slides} now={now} />

      <section id="now" className="wrap pt-14 md:pt-24">
        <Heading
          title="Grab your seats."
          more={{ href: "/schedule", label: "All times" }}
        >
          Pick a day, tap a time, choose where you sit.
        </Heading>
        <div className="mt-7">
          <NowShowing week={week} films={films} now={now} />
        </div>
      </section>

      <section className="wrap pt-24 md:pt-36">
        <Heading
          title="One hall. 210 seats. See yours first."
          more={{ href: "/hall", label: "Look around the hall" }}
        >
          This is the hall of {cinema.short}, measured seat by seat. Before you book you
          see the screen the way you will on the night.
        </Heading>
        <HallViews />
      </section>

      <section id="prices" className="wrap pt-24 md:pt-36">
        <Heading title="One price, every row.">
          Front or back, a seat costs the same. A couple box is for two and has walls of
          its own.
        </Heading>
        <Prices />
      </section>

      {coming.length > 0 && (
        <section className="wrap overflow-x-clip pt-24 md:pt-36">
          <Heading
            title="Save the date."
            more={{ href: "/movies#soon", label: "All coming films" }}
          />
          <Coming films={coming} />
        </section>
      )}

      <section className="wrap pt-24 md:pt-36">
        <GettingHere />
      </section>
    </>
  );
}
