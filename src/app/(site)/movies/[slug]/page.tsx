import { ExternalLink } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { Fresh } from "@/components/fresh";
import { JsonLd } from "@/components/json-ld";
import { Save } from "@/components/save";
import { FilmTimes, Remember } from "@/components/timetable";
import { Count } from "@/lib/count";
import { isComing, picture, type Film } from "@/lib/film";
import { startsAt, type Show, type Week } from "@/lib/shows";
import { length, monthDay, rightNow, weekday } from "@/lib/time";
import { getFilm, getFilms, getWeek } from "@/server/programme";
import { getSite } from "@/server/site";
import { SITE_URL } from "@/server/url";

type Props = { params: Promise<{ slug: string }> };

export const revalidate = 600;
export const generateStaticParams = async () =>
  (await getFilms()).map(({ slug }) => ({ slug }));

async function load({ params }: Props): Promise<Film> {
  return (await getFilm((await params).slug)) ?? notFound();
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const film = await load(props);
  const { name } = await getSite();
  const description = `${film.title} at ${name.name}. ${film.story}`.slice(0, 300);
  const images = [
    {
      url: film.og || picture(film, "wide"),
      ...(film.og && { width: 1200, height: 630 }),
      alt: `${film.title} on the screen, seen from a seat in the middle of the hall`,
    },
  ];
  return {
    title: `${film.title}: times and tickets`,
    description,
    alternates: { canonical: `/movies/${film.slug}` },
    openGraph: {
      type: "website",
      siteName: name.name,
      title: `${film.title} at ${name.name}`,
      description: film.line,
      images,
    },
  };
}

/** What search engines may know: the film, and its shows once they are real. */
function facts(film: Film, shows: Show[], sample: boolean) {
  const movie = {
    "@type": "Movie",
    name: film.title,
    image: new URL(picture(film, "poster"), SITE_URL).href,
    description: film.story,
    ...(film.release && { dateCreated: film.release }),
    genre: film.genres,
    director: film.director.split(", ").map((name) => ({ "@type": "Person", name })),
    actor: film.cast.map((name) => ({ "@type": "Person", name })),
    ...(film.runtime && { duration: `PT${film.runtime}M` }),
  };
  if (sample) return { "@context": "https://schema.org", ...movie };
  return {
    "@context": "https://schema.org",
    "@graph": shows.map((show) => ({
      "@type": "ScreeningEvent",
      name: film.title,
      startDate: new Date(startsAt(show)).toISOString(),
      endDate: new Date(startsAt(show) + (film.runtime ?? 120) * 60_000).toISOString(),
      inLanguage: show.language,
      location: { "@id": `${SITE_URL}/#${show.cinema}` },
      workPresented: movie,
      offers: {
        "@type": "Offer",
        url: `${SITE_URL}/book/${show.id}`,
      },
    })),
  };
}

export default async function Page(props: Props) {
  const film = await load(props);
  const now = rightNow();
  const [{ state }, week] = await Promise.all([getSite(), getWeek(now)]);
  const shows = week
    .flatMap((entry) => entry.shows)
    .filter((show) => show.film === film.slug);
  const details = [
    ["Languages", film.languages.join(", ")],
    ["Length", film.runtime ? length(film.runtime) : "Not announced yet"],
    ["Rating", film.rating || "Not announced yet"],
    [film.director.includes(",") ? "Directors" : "Director", film.director],
    ["With", film.cast.join(", ")],
  ];
  return (
    <div style={{ "--accent": film.accent } as React.CSSProperties}>
      <Fresh built={now} />
      <Count step="film" film={film.slug} />
      <JsonLd data={facts(film, shows, state.sample)} />
      <div className="relative -mt-[4.25rem] h-[46svh] max-h-[34rem] min-h-72 overflow-hidden md:h-[68svh] md:max-h-[42rem]">
        <Image
          src={picture(film, "wide")}
          alt=""
          fill
          preload
          fetchPriority="high"
          sizes="100vw"
          quality={60}
          className="object-cover"
          style={{ objectPosition: film.focus }}
        />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,#0c0a0fa0,#0c0a0f00_30%,#0c0a0f00_45%,#0c0a0f)]" />
      </div>
      <div className="wrap relative -mt-20 md:-mt-52">
        <div className="grid gap-x-14 gap-y-10 lg:grid-cols-[1fr_26rem]">
          <div>
            <h1 className="text-[clamp(2.7rem,1.6rem+5vw,5.75rem)] leading-[0.94] font-extrabold tracking-[-0.045em]">
              {film.title}
            </h1>
            <p className="text-text/90 mt-3 text-lg md:text-2xl">{film.line}</p>
            <div className="mt-8 lg:hidden">
              <Times film={film} shows={shows} week={week} now={now} />
            </div>
            <p className="text-soft mt-9 max-w-2xl text-[17px] leading-relaxed md:mt-10 md:text-lg">
              {film.story}
            </p>
            <dl className="divide-line border-line mt-8 max-w-2xl divide-y border-y">
              {details.map(([name, value]) => (
                <div key={name} className="grid grid-cols-[6.5rem_1fr] gap-4 py-3">
                  <dt className="text-faint">{name}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-7 flex flex-wrap gap-3">
              <Save film={film} words />
              <a
                href={`https://www.youtube.com/results?search_query=${encodeURIComponent(`${film.title} official trailer`)}`}
                target="_blank"
                rel="noopener"
                className="ghost"
              >
                Trailer on YouTube <ExternalLink className="size-4" aria-hidden />
              </a>
            </div>
          </div>
          <aside className="hidden lg:block">
            <div className="sticky top-24 rounded-3xl bg-[#16131bf5] p-7">
              <Times film={film} shows={shows} week={week} now={now} />
            </div>
          </aside>
        </div>
        {film.seat && (
          <figure className="mt-16 overflow-hidden rounded-2xl md:mt-24 md:rounded-3xl">
            <Image
              src={picture(film, "seat")}
              alt={`${film.title} on the screen of the hall`}
              width={1200}
              height={630}
              sizes="(max-width: 1280px) 100vw, 1216px"
              className="w-full"
            />
            <figcaption className="bg-panel text-soft px-5 py-4">
              This is what it looks like from the middle of the hall.
            </figcaption>
          </figure>
        )}
      </div>
    </div>
  );
}

function Times({
  film,
  shows,
  week,
  now,
}: {
  film: Film;
  shows: Show[];
  week: Week;
  now: number;
}) {
  if (shows.length)
    return (
      <>
        <h2 className="mb-5 text-2xl">Choose a time</h2>
        <FilmTimes film={film} week={week} now={now} />
      </>
    );
  const soon = isComing(film, week[0].day);
  return (
    <>
      <h2 className="text-2xl">
        {soon
          ? film.release
            ? `Opens ${weekday(film.release)}, ${monthDay(film.release)}`
            : "Coming soon"
          : "No shows at the moment"}
      </h2>
      {soon && (
        <>
          <p className="text-soft mt-2 mb-5">Seats can be chosen a week before.</p>
          {film.release && <Remember film={film} />}
        </>
      )}
    </>
  );
}
