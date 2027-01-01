import type { Metadata } from "next";
import { JsonLd } from "@/components/json-ld";
import { Heading } from "@/components/sections";
import { About, GettingHere, Others, Talk } from "@/components/visit";
import { cinemaFacts } from "@/server/seo";
import { getCinemas, getSite } from "@/server/site";

export async function generateMetadata(): Promise<Metadata> {
  const [{ name }, cinemas] = await Promise.all([getSite(), getCinemas()]);
  return {
    title: "Address, phone and directions",
    description: `How to reach ${name.name}: ${cinemas.map((cinema) => `${cinema.name}, ${cinema.address.join(", ")}`).join("; ")}.`,
    alternates: { canonical: "/visit" },
  };
}

export default async function Page() {
  const [site, cinemas] = await Promise.all([getSite(), getCinemas()]);
  return (
    <div className="wrap pt-6 md:pt-10">
      <JsonLd data={cinemaFacts(site, cinemas)} />
      <GettingHere as="h1" title={site.home.visitTitle} text={site.home.visitText} />
      <About />
      <section className="pt-20 md:pt-28">
        <Heading title="Somebody to talk to" />
        <Talk />
      </section>
      <Others />
    </div>
  );
}
