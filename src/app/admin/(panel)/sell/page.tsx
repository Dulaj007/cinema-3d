import type { Metadata } from "next";
import Link from "next/link";
import { Chips, Head, Nothing } from "@/admin/parts";
import { addDays, clock, dayAt, dayName, rightNow, timeAt } from "@/lib/time";
import { openCinemas, showsOf } from "@/server/door";
import { LATE } from "@/server/orders";
import { requireAdmin } from "@/server/sessions";

export const metadata: Metadata = { title: "Sell" };

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ cinema?: string; day?: string }>;
}) {
  await requireAdmin("manager", "door");
  const [wanted, places] = await Promise.all([searchParams, openCinemas()]);
  const now = rightNow();
  const days = Array.from({ length: 7 }, (_, i) => addDays(dayAt(now), i));
  const day = days.find((one) => one === wanted.day) ?? days[0];
  const cinema = places.find(({ id }) => id === wanted.cinema) ?? places[0];
  const href = (values: { cinema?: string; day?: string }) =>
    `/admin/sell?${new URLSearchParams({ cinema: cinema.id, day, ...values })}`;
  const list = cinema
    ? (await showsOf(cinema.id, day)).filter(({ starts }) => now < starts + LATE)
    : [];
  return (
    <>
      <Head title="Sell">For people who stand in front of you.</Head>
      {cinema && (
        <>
          <Chips
            label="Cinema"
            now={cinema.id}
            items={places.map(({ id, short }) => ({
              key: id,
              label: short,
              href: href({ cinema: id }),
            }))}
          />
          <Chips
            label="Day"
            now={day}
            items={days.map((one) => ({
              key: one,
              label: dayName(one, days[0]),
              href: href({ day: one }),
            }))}
          />
        </>
      )}
      {list.length ? (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {list.map(({ id, film, hall, starts, language, seats, sold }) => {
            const left = seats - sold;
            return (
              <li key={id}>
                <Link
                  href={`/admin/sell/${id}`}
                  className="bg-panel hover:bg-raised flex h-full items-center gap-4 rounded-2xl p-4 transition-colors"
                >
                  <span className="font-display w-26 shrink-0 text-[1.4rem] font-bold whitespace-nowrap tabular-nums">
                    {clock(timeAt(starts))}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{film}</span>
                    <span className="text-soft block truncate text-[14px]">
                      {[hall, language].filter(Boolean).join(", ")}
                    </span>
                    <span
                      className={`block text-[14px] ${left < seats / 8 ? "text-glow" : "text-faint"}`}
                    >
                      {left ? `${left} seats left` : "Sold out"}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <Nothing>Nothing can be sold on this day.</Nothing>
      )}
    </>
  );
}
