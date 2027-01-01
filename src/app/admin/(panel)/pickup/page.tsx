import type { Metadata } from "next";
import { Chips, Head, Nothing } from "@/admin/parts";
import { Pickup } from "@/admin/pickup";
import { dayAt, rightNow } from "@/lib/time";
import { foodOf, openCinemas } from "@/server/door";
import { requireAdmin } from "@/server/sessions";

export const metadata: Metadata = { title: "Food orders" };

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ cinema?: string }>;
}) {
  await requireAdmin("manager", "door");
  const [wanted, places] = await Promise.all([searchParams, openCinemas()]);
  const cinema = places.find(({ id }) => id === wanted.cinema) ?? places[0];
  return (
    <>
      <Head title="Food orders">What people have ordered for the films of today.</Head>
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
          <Pickup key={cinema.id} orders={await foodOf(cinema.id, dayAt(rightNow()))} />
        </>
      ) : (
        <Nothing>Add a cinema first.</Nothing>
      )}
    </>
  );
}
