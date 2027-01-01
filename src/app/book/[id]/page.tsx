import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { Booking } from "@/components/booking/booking";
import { clock, monthDay, rightNow, weekday } from "@/lib/time";
import { waysToPay } from "@/server/orders";
import { menuOf } from "@/lib/extras";
import { getMenu, offersFor, publicOffer } from "@/server/extras";
import { currentPerson } from "@/server/people";
import { getShow } from "@/server/programme";
import { book, letGo } from "./actions";

type Props = { params: Promise<{ id: string }> };

// Somebody may have taken a seat a second ago, so this page is never kept.
export const dynamic = "force-dynamic";

const load = cache(async (id: string) => {
  const found = /^[a-z0-9-]{5,80}$/.test(id) ? await getShow(id) : undefined;
  if (!found || found.closed) notFound();
  return found;
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { show, film } = await load((await params).id);
  return {
    title: `Seats for ${film.title}, ${weekday(show.day)} ${monthDay(show.day)}, ${clock(show.time)}`,
    robots: { index: false },
  };
}

export default async function Page({ params }: Props) {
  const [{ show, film, hall, prices, taken }, ways, me, menu] = await Promise.all([
    load((await params).id),
    waysToPay(),
    currentPerson(),
    getMenu(),
  ]);
  return (
    <Booking
      show={show}
      film={film}
      hall={hall}
      prices={prices}
      sold={taken}
      ways={ways}
      menu={menuOf(menu, show.cinema).filter(({ asked }) => asked)}
      offers={(await offersFor(show)).map(publicOffer)}
      book={book}
      letGo={letGo}
      known={me && { name: me.name, phone: me.phone, email: me.email }}
      now={rightNow()}
    />
  );
}
