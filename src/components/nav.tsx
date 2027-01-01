"use client";

import { CalendarClock, Clapperboard, Ticket, UserRound } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMe } from "@/lib/me";

interface Place {
  href: string;
  label: string;
  /** Pages that belong to it as well. */
  under?: string;
}

/**
 * In the header, where there is room for words. Only what people come for: the hall, the food and the
 * way to the cinema are on the front page and in the footer.
 */
const top: Place[] = [
  { href: "/movies", label: "Movies" },
  { href: "/schedule", label: "Showtimes" },
  { href: "/tickets", label: "My tickets", under: "/order" },
];

/** At the bottom of a phone. */
const tabs = [
  { href: "/", label: "Home", icon: Clapperboard, under: "/movies" },
  { href: "/schedule", label: "Showtimes", icon: CalendarClock },
  { href: "/tickets", label: "My tickets", icon: Ticket, under: "/order" },
  { href: "/profile", label: "Profile", icon: UserRound },
];

function useCurrent() {
  const path = usePathname();
  return ({ href, under }: Place) =>
    path === href ||
    (href !== "/" && path.startsWith(href)) ||
    Boolean(under && path.startsWith(under));
}

/** Links in the header, from tablets upwards. */
export function TopLinks() {
  const current = useCurrent();
  return (
    <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
      {top.map((place) => (
        <Link
          key={place.href}
          href={place.href}
          aria-current={current(place) ? "page" : undefined}
          className="text-soft hover:text-text aria-[current]:text-text rounded-full px-3 py-2 text-[15px] whitespace-nowrap transition-colors aria-[current]:bg-[#fff0e614] lg:px-4"
        >
          {place.label}
        </Link>
      ))}
    </nav>
  );
}

/** The way to the profile on a computer, with a face when there is one. */
export function ProfileLink() {
  const person = useMe()?.person;
  return (
    <Link
      href="/profile"
      aria-label={person ? `Profile of ${person.name}` : "Profile"}
      className="text-soft hover:text-text hidden size-11 place-content-center rounded-full transition-colors md:grid"
    >
      {person?.picture ? (
        <Image
          src={person.picture}
          alt=""
          width={60}
          height={60}
          className="size-7 rounded-full"
        />
      ) : person ? (
        <span className="bg-ember text-night font-display grid size-7 place-content-center rounded-full text-sm font-bold">
          {person.name[0].toUpperCase()}
        </span>
      ) : (
        <UserRound className="size-5" strokeWidth={1.8} aria-hidden />
      )}
    </Link>
  );
}

/** Links within reach of the thumb, on phones. */
export function TabBar() {
  const current = useCurrent();
  return (
    <nav
      aria-label="Main"
      className="border-line fixed inset-x-0 bottom-0 z-40 border-t bg-[#110e15] pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <ul className="mx-auto grid max-w-md grid-cols-4">
        {tabs.map((place) => (
          <li key={place.href}>
            <Link
              href={place.href}
              aria-current={current(place) ? "page" : undefined}
              className="text-faint aria-[current]:text-ember grid h-16 place-content-center justify-items-center gap-1 text-[11px] font-medium"
            >
              <place.icon className="size-[22px]" strokeWidth={1.8} aria-hidden />
              {place.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
