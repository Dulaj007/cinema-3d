import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Chips, Head, Nothing } from "@/admin/parts";
import { Pickup } from "@/admin/pickup";
import { dayAt, rightNow } from "@/lib/time";
import { foodOf, openCinemas } from "@/server/door";
import { requireAdmin } from "@/server/sessions";
import { getSite } from "@/server/site";

export const metadata: Metadata = { title: "To serve" };

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ cinema?: string }>;
}) {
  await requireAdmin("manager", "door");
  const [wanted, places, { food }] = await Promise.all([
    searchParams,
    openCinemas(),
    getSite(),
  ]);
  if (!food.on) notFound();
  const cinema = places.find(({ id }) => id === wanted.cinema) ?? places[0];
  return (
    <>
      <Head title="To serve">
        What people have ordered for the films of today.{" "}
        {food.way === "seat"
          ? "Bring it to their seats."
          : "They come to the counter with their ticket."}
      </Head>
      {cinema ? (
        <>
          <Chips
            label="Cinema"
            now={cinema.id}
            items={places.map(({ id, short }) => ({
              key: id,
              label: short,
              href: `/admin/pickup?cinema=${id}`,
            }))}
          />
          <Pickup
            key={cinema.id}
            orders={await foodOf(cinema.id, dayAt(rightNow()))}
            toSeat={food.way === "seat"}
          />
        </>
      ) : (
        <Nothing>Add a cinema first.</Nothing>
      )}
    </>
  );
}
