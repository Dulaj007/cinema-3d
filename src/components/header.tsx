import { Phone } from "lucide-react";
import Link from "next/link";
import { PREVIEW, cinema } from "@/data/cinema";
import { Logo } from "./logo";
import { TopLinks } from "./nav";

/** Says that this is a proposal, for as long as it is one. */
export function PreviewNote() {
  if (!PREVIEW) return null;
  return (
    <p className="text-soft relative z-50 bg-[#1b161f] px-4 py-2 text-center text-[13px] leading-snug">
      Preview with sample times. For real tickets call{" "}
      <a
        href={cinema.phone.href}
        className="text-text decoration-faint font-semibold whitespace-nowrap underline underline-offset-2"
      >
        {cinema.phone.label}
      </a>
    </p>
  );
}

export function Header() {
  return (
    <header className="pointer-events-none sticky top-0 z-40 px-3 pt-3 md:px-6">
      <div className="border-line pointer-events-auto mx-auto flex h-14 max-w-[76rem] items-center justify-between rounded-full border bg-[#120f16f2] pr-1.5 pl-3 md:bg-[#120f16b8] md:pl-4 md:backdrop-blur-xl">
        <Link
          href="/"
          aria-label="Misty Lite Nawalapitiya, home"
          className="rounded-full"
        >
          <Logo id="header" />
        </Link>
        <TopLinks />
        <div className="flex items-center gap-1.5">
          <a
            href={cinema.phone.href}
            aria-label={`Call the cinema, ${cinema.phone.label}`}
            className="text-soft hover:text-text grid size-11 place-content-center rounded-full transition-colors"
          >
            <Phone className="size-5" strokeWidth={1.8} aria-hidden />
          </a>
          <Link href="/schedule" className="cta min-h-11 px-5 py-2 text-[15px]">
            Book
          </Link>
        </div>
      </div>
    </header>
  );
}
