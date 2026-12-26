"use client";

import { Armchair, CalendarClock, Clapperboard, MapPin, Ticket } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const places = [
  { href: "/", label: "Films", icon: Clapperboard, under: "/movies" },
  { href: "/schedule", label: "Times", icon: CalendarClock },
  { href: "/hall", label: "The hall", icon: Armchair },
  { href: "/tickets", label: "My tickets", icon: Ticket },
  { href: "/visit", label: "Visit", icon: MapPin },
];

function useCurrent() {
  const path = usePathname();
  return ({ href, under }: (typeof places)[number]) =>
    path === href ||
    (href !== "/" && path.startsWith(href)) ||
    Boolean(under && path.startsWith(under));
}

/** Links in the header, from tablets upwards. */
export function TopLinks() {
  const current = useCurrent();
  return (
    <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
      {places.map((place) => (
        <Link
          key={place.href}
          href={place.href}
          aria-current={current(place) ? "page" : undefined}
          className="text-soft hover:text-text aria-[current]:text-text rounded-full px-3.5 py-2 text-[15px] transition-colors aria-[current]:bg-[#fff0e614]"
        >
          {place.label}
        </Link>
      ))}
    </nav>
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
      <ul className="mx-auto grid max-w-md grid-cols-5">
        {places.map((place) => (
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
