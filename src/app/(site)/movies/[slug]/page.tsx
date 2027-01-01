import { ExternalLink } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Fresh } from "@/components/fresh";
import { JsonLd } from "@/components/json-ld";
import { BookBar } from "@/components/quick-book";
import { Save } from "@/components/save";
import { Share } from "@/components/share";
import { FilmTimes, Remember } from "@/components/timetable";
import { PlaySign, Trailer } from "@/components/trailer";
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
  const [{ name, state }, week, films] = await Promise.all([
    getSite(),
    getWeek(now),
    getFilms(),
  ]);
  const shows = week
    .flatMap((entry) => entry.shows)
    .filter((show) => show.film === film.slug);
  const today = week[0].day;
  const coming = isComing(film, today);
  const formats = [...new Set(shows.map(({ format }) => format))];
  const short = [film.rating, film.runtime && length(film.runtime), ...film.genres];
  const details = [
    [
      coming ? "Opens" : "Opened",
      film.release
        ? `${monthDay(film.release)} ${film.release.slice(0, 4)}`
        : "Not announced yet",
    ],
    ["Languages", film.languages.join(", ")],
    ["Shown in", formats.join(" and ")],
    [film.director.includes(",") ? "Directors" : "Director", film.director],
    ["From", film.country],
  ].filter(([, value]) => value);
  const on = new Set(week.flatMap((entry) => entry.shows.map((show) => show.film)));
  const others = films
    .filter(({ slug }) => slug !== film.slug && on.has(slug))
    .slice(0, 6);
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
        {film.trailer && (
          <div className="absolute inset-x-0 top-[4.25rem] bottom-20 grid place-content-center md:bottom-52">
            <Trailer film={film} className="group grid justify-items-center gap-3">
              <PlaySign />
              <span className="text-[15px] font-semibold [text-shadow:0_1px_12px_#000c] md:text-base">
                Watch the trailer
              </span>
            </Trailer>
          </div>
        )}
      </div>
      <div className="wrap relative -mt-20 md:-mt-52">
        <div className="grid gap-x-14 gap-y-10 lg:grid-cols-[1fr_26rem]">
          <div className="min-w-0">
            <h1 className="text-[clamp(2.7rem,1.6rem+5vw,5.75rem)] leading-[0.94] font-extrabold tracking-[-0.045em]">
              {film.title}
            </h1>
            <p className="text-text/90 mt-3 text-lg md:text-2xl">{film.line}</p>
            <ul className="mt-5 flex flex-wrap gap-2">
              {short.filter(Boolean).map((fact) => (
                <li
                  key={fact}
                  className="rounded-full bg-[#fff0e617] px-3.5 py-1.5 text-[14.5px] font-medium"
                >
                  {fact}
                </li>
              ))}
            </ul>
            <div className="mt-8 lg:hidden">
              <BookBar film={film} week={week} now={now}>
                <Times film={film} shows={shows} week={week} now={now} short />
              </BookBar>
            </div>
            <div className="mt-8 flex flex-wrap gap-2.5">
              <Save film={film} words />
              <Share title={`${film.title} at ${name.name}`} />
            </div>
            <h2 className="mt-12 text-3xl md:text-4xl">What it is about</h2>
            <p className="text-soft mt-4 max-w-2xl text-[17px] leading-relaxed md:text-lg">
              {film.story}
            </p>
            {film.cast.length > 0 && (
              <>
                <h2 className="mt-12 text-3xl md:text-4xl">Who is in it</h2>
                <ul className="mt-5 grid max-w-2xl gap-x-8 gap-y-1 text-[17px] sm:grid-cols-2">
                  {film.cast.map((person) => (
                    <li key={person} className="border-line border-b py-2.5 font-medium">
                      {person}
                    </li>
                  ))}
                </ul>
              </>
            )}
            <h2 className="mt-12 text-3xl md:text-4xl">Good to know</h2>
            <dl className="divide-line border-line mt-5 max-w-2xl divide-y border-y">
              {details.map(([name, value]) => (
                <div key={name} className="grid grid-cols-[6.5rem_1fr] gap-4 py-3">
                  <dt className="text-faint">{name}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-6 flex flex-wrap gap-2.5">
              {!film.trailer && (
                <Out
                  href={`https://www.youtube.com/results?search_query=${encodeURIComponent(`${film.title} official trailer`)}`}
                >
                  Trailer on YouTube
                </Out>
              )}
              {film.imdb && (
                <Out href={`https://www.imdb.com/title/${film.imdb}/`}>More on IMDb</Out>
              )}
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
        {others.length > 0 && (
          <section className="overflow-x-clip pt-20 md:pt-28">
            <h2 className="text-3xl md:text-4xl">Also on now</h2>
            <ul className="rail mt-6 md:gap-5">
              {others.map((other) => (
                <li key={other.slug} className="w-[9rem] md:w-48">
                  <Link href={`/movies/${other.slug}`} className="group block">
                    <span className="block overflow-hidden rounded-xl">
                      <Image
                        src={picture(other, "poster")}
                        alt=""
                        width={720}
                        height={1080}
                        sizes="192px"
                        className="ease-soft aspect-2/3 w-full object-cover transition-transform duration-700 group-hover:scale-[1.035]"
                      />
                    </span>
                    <span className="mt-3 block leading-snug font-medium">
                      {other.title}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}

const Out = ({ href, children }: { href: string; children: string }) => (
  <a href={href} target="_blank" rel="noopener" className="ghost">
    {children} <ExternalLink className="size-4" aria-hidden />
  </a>
);

function Times({
  film,
  shows,
  week,
  now,
  short,
}: {
  film: Film;
  shows: Show[];
  week: Week;
  now: number;
  short?: boolean;
}) {
  if (shows.length)
    return (
      <>
        <h2 className={`text-2xl ${short ? "mb-3" : "mb-5"}`}>Choose a time</h2>
        <FilmTimes film={film} week={week} now={now} short={short} />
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
