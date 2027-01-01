"use client";

import { Phone } from "lucide-react";
import Link from "next/link";
import { useSync } from "@/lib/me";
import { tel } from "@/lib/site";
import { CinemaSwitch } from "./cinema-switch";
import { useInstallOffer } from "./install";
import { Logo } from "./logo";
import { ProfileLink, TopLinks } from "./nav";
import { BookButton } from "./quick-book";
import { useCinema, useSite } from "./site";

/** Says that the times are samples, for as long as they are. */
export function PreviewNote() {
  const { sample } = useSite();
  const { phone } = useCinema();
  if (!sample) return null;
  return (
    <p className="text-soft relative z-50 bg-[#1b161f] px-4 py-2 text-center text-[13px] leading-snug">
      Demo with sample times, nothing is sold.
      {phone && (
        <>
          {" "}
          For real tickets call{" "}
          <a
            href={tel(phone)}
            className="text-text decoration-faint font-semibold whitespace-nowrap underline underline-offset-2"
          >
            {phone}
          </a>
        </>
      )}
    </p>
  );
}

export function Header() {
  useSync();
  useInstallOffer();
  const { name } = useSite();
  const { phone } = useCinema();
  return (
    <header className="pointer-events-none sticky top-0 z-40 px-3 pt-3 md:px-6">
      <div className="border-line pointer-events-auto mx-auto flex h-14 max-w-[76rem] items-center justify-between rounded-full border bg-[#120f16f2] pr-1.5 pl-3 md:bg-[#120f16b8] md:pl-4 md:backdrop-blur-xl">
        <Link href="/" aria-label={`${name}, home`} className="min-w-0 rounded-full">
          <Logo id="header" />
        </Link>
        <TopLinks />
        <div className="flex shrink-0 items-center gap-0.5 md:gap-1.5">
          <CinemaSwitch />
          {phone && (
            <a
              href={tel(phone)}
              aria-label={`Call the cinema, ${phone}`}
              className="text-soft hover:text-text grid size-11 place-content-center rounded-full transition-colors max-[359px]:hidden"
            >
              <Phone className="size-5" strokeWidth={1.8} aria-hidden />
            </a>
          )}
          <ProfileLink />
          <BookButton className="cta min-h-11 px-5 py-2 text-[15px]">Book</BookButton>
        </div>
      </div>
    </header>
  );
}
