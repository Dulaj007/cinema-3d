import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FoodList } from "@/components/food";
import { Fresh } from "@/components/fresh";
import { Heading } from "@/components/sections";
import { servingText } from "@/lib/site";
import { rightNow } from "@/lib/time";
import { getMenu, getOffers } from "@/server/extras";
import { getSite } from "@/server/site";

export const revalidate = 600;

export async function generateMetadata(): Promise<Metadata> {
  const [{ name, food }, menu] = await Promise.all([getSite(), getMenu()]);
  return {
    title: menu.length ? food.name : "Offers",
    description: menu.length
      ? `${food.name} at ${name.name}. Order it with your seats. ${servingText(food)}`
      : `Offers at ${name.name}.`,
    alternates: { canonical: "/food" },
  };
}

export default async function Page() {
  const now = rightNow();
  const [{ home, food }, menu, offers] = await Promise.all([
    getSite(),
    getMenu(),
    getOffers(),
  ]);
  if (!menu.length && !offers.length) notFound();
  return (
    <div className="wrap pt-10 md:pt-16">
      <Fresh built={now} />
      <Heading as="h1" title={menu.length ? home.foodTitle || food.name : "Offers"}>
        {menu.length > 0 && (home.foodText || servingText(food))}
      </Heading>
      <FoodList menu={menu} offers={offers} now={now} />
      <div className="bg-panel mt-16 flex flex-wrap items-center justify-between gap-5 rounded-3xl p-6 md:mt-24 md:p-9">
        <p className="font-display text-2xl font-bold md:text-3xl">
          {menu.length ? "Add it when you pick your seats." : "They count when you book."}
        </p>
        <Link href="/schedule" className="cta">
          See the times
        </Link>
      </div>
    </div>
  );
}
