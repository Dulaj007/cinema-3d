import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { sell } from "@/app/admin/(panel)/orders/actions";
import { Booking } from "@/components/booking/booking";
import { menuOf } from "@/lib/extras";
import { rightNow } from "@/lib/time";
import { getMenu, offersFor, publicOffer } from "@/server/extras";
import { getShow } from "@/server/programme";
import { requireAdmin } from "@/server/sessions";

export const metadata: Metadata = { title: "Sell" };

/** The same seats and the same hall as on the site, with the till at the end. */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin("manager", "door");
  const found = await getShow((await params).id);
  if (!found || found.closed) notFound();
  const { show, film, hall, prices, taken } = found;
  return (
    <Booking
      show={show}
      film={film}
      hall={hall}
      prices={prices}
      sold={taken}
      ways={["counter"]}
      menu={menuOf(await getMenu(), show.cinema)}
      offers={(await offersFor(show)).map(publicOffer)}
      book={sell}
      till
      now={rightNow()}
    />
  );
}
