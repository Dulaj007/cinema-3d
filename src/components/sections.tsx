import { ArrowRight, MapPin, MessageCircle, Phone } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { PRICES, cinema, rupees } from "@/data/cinema";
import { picture, type Film } from "@/data/films";
import { monthDay, weekday } from "@/lib/time";
import { Hills } from "./hills";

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

const tickets = [
  { name: "Adult", price: PRICES.adult, note: "Rows C to K" },
  { name: "Child", price: PRICES.child, note: "Rows C to K" },
  { name: "Couple box", price: PRICES.box, note: "For two, rows A and B" },
];

/** Three kinds of tickets, and nothing else to work out. */
export function Prices() {
  return (
    <ul className="mt-8 grid gap-3 md:mt-10 md:grid-cols-3 md:gap-5">
      {tickets.map(({ name, price, note }, i) => (
        <li
          key={name}
          className="flex items-center justify-between gap-4 rounded-2xl p-5 md:block md:p-8"
          style={{
            background: [
              "linear-gradient(120deg,#ffb765,#ff7f4d)",
              "linear-gradient(120deg,#ff7f61,#e8386a)",
              "linear-gradient(120deg,#c22a63,#6f1a55)",
            ][i],
            color: i < 2 ? "#240a08" : "#fff",
          }}
        >
          <div>
            <h3 className="text-2xl md:text-3xl">{name}</h3>
            <p className="mt-1 text-[15px] opacity-85">{note}</p>
          </div>
          <p className="font-display text-[2rem] font-extrabold tracking-tight whitespace-nowrap tabular-nums md:mt-14 md:text-5xl">
            {rupees(price)}
          </p>
        </li>
      ))}
    </ul>
  );
}

/** Films that open later, soonest first. */
export function Coming({ films }: { films: Film[] }) {
  return (
    <ul className="rail mt-8 md:mt-10 md:gap-5">
      {films.map((film) => (
        <li key={film.slug} className="w-[10.5rem] md:w-56">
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
              {monthDay(film.release)}
              <span className="text-faint ml-1.5 font-sans text-sm font-normal">
                {weekday(film.release)}
              </span>
            </span>
            <span className="mt-0.5 block leading-snug font-medium">{film.title}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function GettingHere({ as }: { as?: "h1" | "h2" }) {
  return (
    <div className="relative isolate overflow-hidden rounded-3xl bg-[#1d1323] px-5 pt-9 pb-40 md:px-12 md:pt-14 md:pb-52">
      <Hills className="bottom-0 -z-10 h-64 md:h-96" />
      <Heading as={as} title={`Find us in ${cinema.town}.`}>
        {cinema.address[0]}. The map takes you to the door.
      </Heading>
      <div className="mt-7 flex flex-wrap gap-2.5">
        <a href={cinema.directions} className="cta">
          <MapPin className="size-5" aria-hidden /> Directions
        </a>
        <a href={cinema.phone.href} className="ghost">
          <Phone className="size-[18px]" aria-hidden /> {cinema.phone.label}
        </a>
        <a href={cinema.whatsapp} className="ghost">
          <MessageCircle className="size-[18px]" aria-hidden /> WhatsApp group
        </a>
      </div>
    </div>
  );
}
