import type { Metadata } from "next";
import { FoodTeaser } from "@/components/food";
import { Fresh } from "@/components/fresh";
import { Hero } from "@/components/hero";
import { JsonLd } from "@/components/json-ld";
import { NowShowing } from "@/components/now-showing";
import { SeatPreview } from "@/components/seat-preview";
import { Coming, Heading } from "@/components/sections";
import { GettingHere } from "@/components/visit";
import { servingText } from "@/lib/site";
import { rightNow } from "@/lib/time";
import { getMenu, getOffers } from "@/server/extras";
import { comingAfter, getFilms, getWeek } from "@/server/programme";
import { cinemaFacts } from "@/server/seo";
import { getCinemas, getSite } from "@/server/site";

// Fresh every ten minutes, and right after a change in the admin panel. The browser hides shows
// that have started in between.
export const revalidate = 600;
export const metadata: Metadata = { alternates: { canonical: "/" } };

export default async function Home() {
  const now = rightNow();
  const [site, cinemas, films, week, menu, offers] = await Promise.all([
    getSite(),
    getCinemas(),
    getFilms(),
    getWeek(now),
    getMenu(),
    getOffers(),
  ]);
  const { home, food } = site;
  const coming = comingAfter(films, week[0].day);
  const next = week.flatMap(({ shows }) => shows)[0]?.film;
  /** What runs on the screen of the hall. */
  const shown = films.find(({ slug }) => slug === next) ?? films[0];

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

      {shown && (
        <section className="wrap pt-24 md:pt-36">
          <Heading
            title={home.hallTitle}
            more={{ href: "/hall", label: "More about the hall" }}
          >
            {home.hallText}
          </Heading>
          <SeatPreview film={shown} />
        </section>
      )}

      {menu.length + offers.length > 0 && (
        <section className="wrap overflow-x-clip pt-24 md:pt-36">
          <Heading
            title={menu.length ? home.foodTitle || food.name : "Offers"}
            more={{ href: "/food", label: "See everything" }}
          >
            {menu.length > 0 && (home.foodText || servingText(food))}
          </Heading>
          <FoodTeaser menu={menu} offers={offers} />
        </section>
      )}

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
