import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Fresh } from "@/components/fresh";
import { NowShowing } from "@/components/now-showing";
import { Save } from "@/components/save";
import { Heading } from "@/components/sections";
import { opening, picture } from "@/lib/film";
import { rightNow } from "@/lib/time";
import { comingAfter, getFilms, getWeek } from "@/server/programme";
import { getSite } from "@/server/site";

export const revalidate = 600;

export async function generateMetadata(): Promise<Metadata> {
  const { name } = await getSite();
  return {
    title: "Films now and soon",
    description: `Films that are on at ${name.name}, and the ones that open next.`,
    alternates: { canonical: "/movies" },
  };
}

export default async function Page() {
  const now = rightNow();
  const [films, week] = await Promise.all([getFilms(), getWeek(now)]);
  return (
    <div className="wrap pt-10 md:pt-16">
      <Fresh built={now} />
      <Heading as="h1" title="On now" />
      <div className="mt-6">
        <NowShowing week={week} films={films} now={now} />
      </div>
      <section id="soon" className="pt-24 md:pt-32">
        <Heading title="Coming soon" />
        <ul className="mt-8 grid gap-4 md:grid-cols-2 md:gap-5">
          {comingAfter(films, week[0].day).map((film) => (
            <li key={film.slug} className="relative">
              <Link
                href={`/movies/${film.slug}`}
                className="group relative flex aspect-[2.1/1] items-end overflow-hidden rounded-2xl p-5 md:rounded-3xl md:p-7"
              >
                <Image
                  src={picture(film, "wide")}
                  alt=""
                  fill
                  sizes="(max-width: 767px) 100vw, 600px"
                  className="ease-soft object-cover transition-transform duration-700 group-hover:scale-[1.035]"
                  style={{ objectPosition: film.focus }}
                />
                <span className="absolute inset-0 bg-gradient-to-t from-[#0c0a0fee] via-[#0c0a0f66] to-[#0c0a0f00]" />
                <span className="font-display relative">
                  <span
                    className="block text-lg font-bold"
                    style={{ color: film.accent }}
                  >
                    {opening(film)}
                  </span>
                  <span className="block text-2xl leading-tight font-bold md:text-3xl">
                    {film.title}
                  </span>
                </span>
              </Link>
              <Save film={film} className="absolute top-3 right-3" />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
