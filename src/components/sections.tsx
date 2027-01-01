import { ArrowRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { opening, openingDay, picture, type Film } from "@/lib/film";
import { Save } from "./save";

export function Heading({
  title,
  children,
  more,
  as: Tag = "h2",
}: {
  title: ReactNode;
  children?: ReactNode;
  more?: { href: string; label: string };
  as?: "h1" | "h2";
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
      <div className="max-w-2xl">
        <Tag className="text-[clamp(2.4rem,1.7rem+3.2vw,4.25rem)] font-extrabold tracking-[-0.04em]">
          {title}
        </Tag>
        {children && (
          <p className="text-soft mt-3 text-[17px] leading-relaxed md:text-lg">
            {children}
          </p>
        )}
      </div>
      {more && (
        <Link
          href={more.href}
          className="hover:text-glow inline-flex items-center gap-1.5 py-2 font-medium"
        >
          {more.label} <ArrowRight className="size-4" aria-hidden />
        </Link>
      )}
    </div>
  );
}

/** Films that open later, soonest first. */
export function Coming({ films }: { films: Film[] }) {
  return (
    <ul className="rail mt-8 md:mt-10 md:gap-5">
      {films.map((film) => (
        <li key={film.slug} className="relative w-[10.5rem] md:w-56">
          <Link href={`/movies/${film.slug}`} className="group block">
            <span className="block overflow-hidden rounded-xl">
              <Image
                src={picture(film, "poster")}
                alt=""
                width={720}
                height={1080}
                sizes="(max-width: 767px) 168px, 224px"
                className="ease-soft aspect-2/3 w-full object-cover transition-transform duration-700 group-hover:scale-[1.035]"
              />
            </span>
            <span
              className="font-display mt-3 block text-lg font-bold"
              style={{ color: film.accent }}
            >
              {opening(film)}
              <span className="text-faint ml-1.5 font-sans text-sm font-normal">
                {openingDay(film)}
              </span>
            </span>
            <span className="mt-0.5 block leading-snug font-medium">{film.title}</span>
          </Link>
          <Save film={film} className="absolute top-1.5 right-1.5" />
        </li>
      ))}
    </ul>
  );
}
