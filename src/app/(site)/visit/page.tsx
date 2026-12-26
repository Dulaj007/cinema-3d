import type { Metadata } from "next";
import { GettingHere, Heading, Prices } from "@/components/sections";
import { cinema } from "@/data/cinema";
import { JsonLd, cinemaFacts } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Address, phone and prices",
  description: `${cinema.name}, ${cinema.address.join(", ")}. Directions, phone ${cinema.phone.label} and ticket prices.`,
  alternates: { canonical: "/visit" },
};

export default function Page() {
  return (
    <div className="wrap pt-6 md:pt-10">
      <JsonLd data={cinemaFacts()} />
      <GettingHere as="h1" />
      <section className="pt-20 md:pt-28">
        <Heading title="What it costs" />
        <Prices />
      </section>
      <section className="pt-20 md:pt-28">
        <Heading title="Somebody to talk to" />
        <dl className="mt-7 grid gap-x-12 gap-y-7 text-[17px] md:grid-cols-3">
          <div>
            <dt className="text-faint">The cinema in {cinema.town}</dt>
            <dd className="mt-1">
              <a
                href={cinema.phone.href}
                className="font-display hover:text-glow text-2xl font-semibold"
              >
                {cinema.phone.label}
              </a>
            </dd>
          </div>
          <div>
            <dt className="text-faint">{cinema.chain.name}, head office</dt>
            <dd className="mt-1">
              <a
                href={cinema.chain.phone.href}
                className="font-display hover:text-glow text-2xl font-semibold"
              >
                {cinema.chain.phone.label}
              </a>
              <span className="text-soft mt-1 block text-[15px]">
                {cinema.chain.phone.hours}
              </span>
            </dd>
          </div>
          <div>
            <dt className="text-faint">Email</dt>
            <dd className="mt-1">
              <a
                href={`mailto:${cinema.chain.email}`}
                className="font-display hover:text-glow text-2xl font-semibold"
              >
                {cinema.chain.email}
              </a>
            </dd>
          </div>
        </dl>
      </section>
    </div>
  );
}
