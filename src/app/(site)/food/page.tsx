import type { Metadata } from "next";
import Link from "next/link";
import { FoodList } from "@/components/food";
import { Fresh } from "@/components/fresh";
import { Heading } from "@/components/sections";
import { rightNow } from "@/lib/time";
import { getMenu, getOffers } from "@/server/extras";
import { getSite } from "@/server/site";

export const revalidate = 600;

export async function generateMetadata(): Promise<Metadata> {
  const { name } = await getSite();
  return {
    title: "Food and offers",
    description: `Popcorn, drinks and offers at ${name.name}. Order them with your seats and pick them up at the counter.`,
    alternates: { canonical: "/food" },
  };
}

export default async function Page() {
  const now = rightNow();
  const [{ home }, menu, offers] = await Promise.all([getSite(), getMenu(), getOffers()]);
  return (
    <div className="wrap pt-10 md:pt-16">
      <Fresh built={now} />
      <Heading as="h1" title={home.foodTitle || "Food and offers"}>
        {home.foodText}
      </Heading>
      <FoodList menu={menu} offers={offers} now={now} />
      <div className="bg-panel mt-16 flex flex-wrap items-center justify-between gap-5 rounded-3xl p-6 md:mt-24 md:p-9">
        <p className="font-display text-2xl font-bold md:text-3xl">
          Add it when you pick your seats.
        </p>
        <Link href="/schedule" className="cta">
          See the times
        </Link>
      </div>
    </div>
  );
}
