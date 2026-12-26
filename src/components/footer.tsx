import { MapPin, MessageCircle, Phone } from "lucide-react";
import Link from "next/link";
import { cinema } from "@/data/cinema";
import { Hills } from "./hills";
import { Logo } from "./logo";

const columns = [
  {
    title: "Films",
    links: [
      ["Now showing", "/#now"],
      ["Coming soon", "/movies#soon"],
      ["All times", "/schedule"],
    ],
  },
  {
    title: "Cinema",
    links: [
      ["The hall", "/hall"],
      ["Prices", "/#prices"],
      ["How to get here", "/visit"],
    ],
  },
  {
    title: "Help",
    links: [
      ["Questions", "/help"],
      ["My tickets", "/tickets"],
      ["Privacy", "/privacy"],
      ["Terms", "/terms"],
    ],
  },
];

export function Footer() {
  return (
    <footer className="relative mt-24 overflow-hidden pb-20 md:mt-32 md:pb-0">
      <div className="wrap relative z-10">
        <div className="border-line grid gap-10 border-t pt-12 md:grid-cols-[1.3fr_2fr]">
          <div>
            <Logo id="footer" large />
            <p className="text-soft mt-5 max-w-xs">{cinema.address.join(", ")}</p>
            <div className="mt-5 flex flex-wrap gap-2">
              <a href={cinema.phone.href} className="ghost min-h-11 px-4 text-[15px]">
                <Phone className="size-4" aria-hidden /> {cinema.phone.label}
              </a>
              <a href={cinema.directions} className="ghost min-h-11 px-4 text-[15px]">
                <MapPin className="size-4" aria-hidden /> Directions
              </a>
              <a href={cinema.whatsapp} className="ghost min-h-11 px-4 text-[15px]">
                <MessageCircle className="size-4" aria-hidden /> WhatsApp group
              </a>
            </div>
          </div>
          <nav aria-label="More pages" className="grid grid-cols-2 gap-8 sm:grid-cols-3">
            {columns.map(({ title, links }) => (
              <div key={title}>
                <p className="font-display text-lg font-semibold">{title}</p>
                <ul className="mt-2">
                  {links.map(([label, href]) => (
                    <li key={href}>
                      <Link
                        href={href}
                        className="text-soft hover:text-text inline-block py-1.5 transition-colors"
                      >
                        {label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>
        <div className="text-faint mt-12 flex flex-wrap items-center justify-between gap-x-8 gap-y-3 text-sm">
          <p>
            Part of{" "}
            <a
              href={cinema.chain.site}
              className="text-soft decoration-faint hover:text-text underline underline-offset-4"
            >
              {cinema.chain.name}
            </a>
          </p>
          <ul className="flex gap-5">
            {cinema.social.map(({ name, href }) => (
              <li key={name}>
                <a
                  href={href}
                  className="text-soft hover:text-text py-2 transition-colors"
                >
                  {name}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="relative mt-6 h-[50vw] max-h-[27rem] min-h-52">
        <p
          aria-hidden
          className="font-display absolute inset-x-0 top-0 text-center text-[22vw] leading-none font-extrabold tracking-[-0.055em] whitespace-nowrap text-transparent select-none xl:text-[18rem]"
          style={{
            backgroundImage:
              "linear-gradient(180deg, #ffb469 12%, #ef5a62 46%, #6d1f52 78%)",
            backgroundClip: "text",
            WebkitBackgroundClip: "text",
          }}
        >
          Misty Lite
        </p>
        <Hills className="top-[6%] bottom-0 md:top-[20%]" />
      </div>
    </footer>
  );
}
