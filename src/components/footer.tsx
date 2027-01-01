import Link from "next/link";
import { links } from "@/lib/site";
import { getMenu, getOffers } from "@/server/extras";
import { getSite } from "@/server/site";
import { ConsentAgain } from "./consent";
import { Hills } from "./hills";
import { Logo } from "./logo";
import { Address, Contact } from "./visit";

const columns = (food: boolean) => [
  {
    title: "Films",
    places: [
      ["Now showing", "/#now"],
      ["Coming soon", "/movies#soon"],
      ["All times", "/schedule"],
    ],
  },
  {
    title: "Cinema",
    places: [
      ["The hall", "/hall"],
      ...(food ? [["Food and offers", "/food"]] : []),
      ["How to get here", "/visit"],
    ],
  },
  {
    title: "Help",
    places: [
      ["Questions", "/help"],
      ["My tickets", "/tickets"],
      ["Privacy", "/privacy"],
      ["Terms", "/terms"],
    ],
  },
];

export async function Footer() {
  const [{ name, contact }, menu, offers] = await Promise.all([
    getSite(),
    getMenu(),
    getOffers(),
  ]);
  return (
    <footer className="relative mt-24 overflow-hidden pb-20 md:mt-32 md:pb-0">
      <div className="wrap relative z-10">
        <div className="border-line grid gap-10 border-t pt-12 md:grid-cols-[1.3fr_2fr]">
          <div>
            <Logo id="footer" large />
            <p className="mt-5 max-w-xs text-[17px]">{name.line}</p>
            <Address />
            <div className="mt-5">
              <Contact small />
            </div>
          </div>
          <nav aria-label="More pages" className="grid grid-cols-2 gap-8 sm:grid-cols-3">
            {columns(menu.length + offers.length > 0).map(({ title, places }) => (
              <div key={title}>
                <p className="font-display text-lg font-semibold">{title}</p>
                <ul className="mt-2">
                  {places.map(([label, href]) => (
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
            Developed by{" "}
            <a
              href="https://ydulaj.com"
              className="text-soft decoration-faint hover:text-text underline underline-offset-4"
            >
              Yasitha Dulaj
            </a>
          </p>
          <ul className="flex flex-wrap gap-x-5">
            <li>
              <ConsentAgain />
            </li>
            {links(contact.social).map(({ name, href }) => (
              <li key={name}>
                <a
                  href={href}
                  className="text-soft hover:text-text inline-block py-2 transition-colors"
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
          className="font-display absolute inset-x-0 top-0 text-center text-[19vw] leading-none font-extrabold tracking-[-0.055em] whitespace-nowrap text-transparent select-none xl:text-[15.5rem]"
          style={{
            backgroundImage:
              "linear-gradient(180deg, #ffb469 12%, #ef5a62 46%, #6d1f52 78%)",
            backgroundClip: "text",
            WebkitBackgroundClip: "text",
          }}
        >
          {name.name}
        </p>
        <Hills className="top-[6%] bottom-0 md:top-[20%]" />
      </div>
    </footer>
  );
}
