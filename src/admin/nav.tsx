"use client";

import {
  Building2,
  Cable,
  CalendarClock,
  ChartNoAxesColumn,
  Clapperboard,
  ExternalLink,
  Heart,
  LayoutDashboard,
  Menu,
  Palette,
  Popcorn,
  ScanLine,
  ShoppingBag,
  Ticket,
  TicketPercent,
  Banknote,
  UserRound,
  UsersRound,
  X,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { Mark } from "@/components/logo";
import type { Role } from "@/db/schema";
import type { Site } from "@/lib/site";

interface Place {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Who may go there. The owner may go everywhere. */
  roles: Role[];
}

/** Called the way the cinema calls it. */
const FOOD = "/admin/food";

const groups: { title: string; places: Place[] }[] = [
  {
    title: "Every day",
    places: [
      { href: "/admin", label: "Overview", icon: LayoutDashboard, roles: ["manager"] },
      {
        href: "/admin/times",
        label: "Show times",
        icon: CalendarClock,
        roles: ["manager"],
      },
      { href: "/admin/orders", label: "Orders", icon: Ticket, roles: ["manager"] },
      {
        href: "/admin/numbers",
        label: "Numbers",
        icon: ChartNoAxesColumn,
        roles: ["manager"],
      },
      { href: "/admin/people", label: "Visitors", icon: Heart, roles: ["manager"] },
      {
        href: "/admin/sell",
        label: "Sell",
        icon: Banknote,
        roles: ["manager", "door"],
      },
      {
        href: "/admin/door",
        label: "Door",
        icon: ScanLine,
        roles: ["manager", "door"],
      },
      {
        href: "/admin/pickup",
        label: "To serve",
        icon: ShoppingBag,
        roles: ["manager", "door"],
      },
    ],
  },
  {
    title: "The site",
    places: [
      { href: "/admin/films", label: "Films", icon: Clapperboard, roles: ["manager"] },
      { href: FOOD, label: "", icon: Popcorn, roles: ["manager"] },
      {
        href: "/admin/offers",
        label: "Offers",
        icon: TicketPercent,
        roles: ["manager"],
      },
      { href: "/admin/cinemas", label: "Cinemas and halls", icon: Building2, roles: [] },
      { href: "/admin/site", label: "Name and texts", icon: Palette, roles: [] },
    ],
  },
  {
    title: "Panel",
    places: [
      { href: "/admin/admins", label: "Admins", icon: UsersRound, roles: [] },
      { href: "/admin/connections", label: "Connections", icon: Cable, roles: [] },
      {
        href: "/admin/account",
        label: "My account",
        icon: UserRound,
        roles: ["manager", "door"],
      },
    ],
  },
];

function Places({ role, food }: { role: Role; food: Site["food"] }) {
  const path = usePathname();
  const here = (href: string) =>
    href === "/admin"
      ? path === href
      : path === href ||
        path.startsWith(`${href}/`) ||
        (href === "/admin/cinemas" && path.startsWith("/admin/halls/"));
  return (
    <div className="grid content-start gap-6">
      {groups.map(({ title, places }) => {
        const open = places.filter(
          ({ href, roles }) =>
            (role === "owner" || roles.includes(role)) &&
            // Without food there is nothing to serve. Its own page stays, to switch it on again.
            (food.on || href !== "/admin/pickup"),
        );
        if (!open.length) return null;
        return (
          <div key={title}>
            <p className="text-faint px-3 text-[13px] font-medium">{title}</p>
            <ul className="mt-1.5 grid gap-0.5">
              {open.map(({ href, label, icon: Icon }) => (
                <li key={href}>
                  <Link
                    href={href}
                    aria-current={here(href) ? "page" : undefined}
                    className="text-soft hover:text-text aria-[current]:text-text aria-[current]:bg-raised flex min-h-11 items-center gap-3 rounded-xl px-3 text-[15px] font-medium transition-colors"
                  >
                    <Icon
                      className={`size-5 ${here(href) ? "text-ember" : ""}`}
                      strokeWidth={1.8}
                      aria-hidden
                    />
                    {href === FOOD ? `${food.name}${food.on ? "" : " (off)"}` : label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}

const Brand = ({ name, id }: { name: string; id: string }) => (
  <Link
    href="/admin"
    className="font-display flex items-center gap-2.5 text-lg font-bold tracking-tight"
  >
    <Mark id={id} className="size-7" />
    {name}
  </Link>
);

const OpenSite = () => (
  <a
    href="/"
    target="_blank"
    className="text-soft hover:text-text flex min-h-11 items-center gap-3 px-3 text-[15px] font-medium"
  >
    <ExternalLink className="size-5" strokeWidth={1.8} aria-hidden /> Open the site
  </a>
);

/** At the side on a computer, behind a button on a phone. */
export function AdminNav({
  site,
  role,
  food,
}: {
  site: string;
  role: Role;
  food: Site["food"];
}) {
  const menu = useRef<HTMLDialogElement>(null);
  const path = usePathname();
  useEffect(() => menu.current?.close(), [path]);
  return (
    <>
      <aside className="border-line no-scrollbar sticky top-0 hidden h-dvh w-60 shrink-0 flex-col gap-7 overflow-y-auto border-r p-4 pt-6 lg:flex">
        <div className="px-3">
          <Brand id="admin-side" name={site} />
        </div>
        <nav aria-label="Admin panel" className="flex-1">
          <Places role={role} food={food} />
        </nav>
        <OpenSite />
      </aside>
      <header className="border-line bg-night/95 sticky top-0 z-40 flex h-14 items-center justify-between border-b pr-1.5 pl-4 lg:hidden">
        <Brand id="admin-top" name={site} />
        <button
          type="button"
          onClick={() => menu.current?.showModal()}
          aria-label="Menu"
          className="grid size-11 place-content-center"
        >
          <Menu className="size-6" />
        </button>
      </header>
      <dialog
        ref={menu}
        aria-label="Menu"
        className="bg-night text-text m-0 ml-auto h-dvh max-h-none w-[min(20rem,100vw)] overflow-y-auto p-4 backdrop:bg-black/60"
        onClick={(event) => event.target === menu.current && menu.current?.close()}
      >
        <div className="mb-4 flex justify-end">
          <button
            type="button"
            onClick={() => menu.current?.close()}
            aria-label="Close"
            className="grid size-11 place-content-center"
          >
            <X className="size-6" />
          </button>
        </div>
        <nav aria-label="Admin panel">
          <Places role={role} food={food} />
        </nav>
        <div className="mt-6">
          <OpenSite />
        </div>
      </dialog>
    </>
  );
}
