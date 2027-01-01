import type { Metadata } from "next";
import { Fresh } from "@/components/fresh";
import { HallViews } from "@/components/hall-views";
import { Hero } from "@/components/hero";
import { JsonLd } from "@/components/json-ld";
import { NowShowing } from "@/components/now-showing";
import { Coming, Heading } from "@/components/sections";
import { GettingHere } from "@/components/visit";
import { rightNow } from "@/lib/time";
import { comingAfter, getFilms, getWeek } from "@/server/programme";
import { cinemaFacts } from "@/server/seo";
import { getCinemas, getSite } from "@/server/site";

// Fresh every ten minutes, and right after a change in the admin panel. The browser hides shows
// that have started in between.
export const revalidate = 600;
export const metadata: Metadata = { alternates: { canonical: "/" } };

export default async function Home() {
  const now = rightNow();
  const [site, cinemas, films, week] = await Promise.all([
    getSite(),
    getCinemas(),
    getFilms(),
    getWeek(now),
  ]);
  const { home } = site;
  const coming = comingAfter(films, week[0].day);

  return (
    <>
      <Fresh built={now} />
      <JsonLd data={cinemaFacts(site, cinemas)} />
      <Hero week={week} films={films} now={now} />

      <section id="now" className="wrap pt-14 md:pt-24">
        <Heading title={home.nowTitle} more={{ href: "/schedule", label: "All times" }}>
          {home.nowText}
        </Heading>
        <div className="mt-7">
          <NowShowing week={week} films={films} now={now} />
        </div>
      </section>

      <section className="wrap pt-24 md:pt-36">
        <Heading
          title={home.hallTitle}
          more={{ href: "/hall", label: "Look around the hall" }}
        >
          {home.hallText}
        </Heading>
        <HallViews />
      </section>

      {coming.length > 0 && (
        <section className="wrap overflow-x-clip pt-24 md:pt-36">
          <Heading
            title={home.soonTitle}
            more={{ href: "/movies#soon", label: "All coming films" }}
          >
            {home.soonText}
          </Heading>
          <Coming films={coming} />
        </section>
      )}

      <section className="wrap pt-24 md:pt-36">
        <GettingHere title={home.visitTitle} text={home.visitText} />
      </section>
    </>
  );
}
