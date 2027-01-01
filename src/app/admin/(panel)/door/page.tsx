import type { Metadata } from "next";
import Link from "next/link";
import { Door } from "@/admin/door";
import { Chips, Head, Nothing } from "@/admin/parts";
import { clock, dayAt, rightNow, timeAt } from "@/lib/time";
import { openCinemas, showsOf } from "@/server/door";
import { requireAdmin } from "@/server/sessions";

export const metadata: Metadata = { title: "Door" };

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ cinema?: string; show?: string }>;
}) {
  await requireAdmin("manager", "door");
  const [wanted, places] = await Promise.all([searchParams, openCinemas()]);
  const cinema = places.find(({ id }) => id === wanted.cinema) ?? places[0];
  if (!cinema)
    return (
      <>
        <Head title="Door" />
        <Nothing>Add a cinema first.</Nothing>
      </>
    );
  const list = await showsOf(cinema.id, dayAt(rightNow()));
  const show = list.find(({ id }) => id === wanted.show);
  const link =
    "bg-panel aria-[current]:outline-ember grid min-w-44 shrink-0 gap-0.5 rounded-2xl px-4 py-3 text-left aria-[current]:outline-2 aria-[current]:-outline-offset-2";
  return (
    <>
      <Head title="Door">Every ticket opens the door once.</Head>
      <Chips
        label="Cinema"
        now={cinema.id}
        items={places.map(({ id, short }) => ({
          key: id,
          label: short,
          href: `/admin/door?cinema=${id}`,
        }))}
      />
      <nav
        aria-label="Which film"
        className="no-scrollbar -mx-4 mb-5 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0"
      >
        <Link
          href={`/admin/door?cinema=${cinema.id}`}
          aria-current={show ? undefined : "true"}
          className={link}
        >
          <span className="font-display text-xl font-bold">All of today</span>
          <span className="text-soft text-[14px]">
            {list.reduce((sum, { inside }) => sum + inside, 0)} of{" "}
            {list.reduce((sum, { sold }) => sum + sold, 0)} inside
          </span>
        </Link>
        {list.map(({ id, film, hall, starts, sold, inside }) => (
          <Link
            key={id}
            href={`/admin/door?cinema=${cinema.id}&show=${id}`}
            aria-current={show?.id === id ? "true" : undefined}
            className={link}
          >
            <span className="font-display text-xl font-bold">
              {clock(timeAt(starts))}
            </span>
            <span className="max-w-48 truncate text-[14px]">
              {film}, {hall}
            </span>
            <span className="text-soft text-[14px]">
              {inside} of {sold} inside
            </span>
          </Link>
        ))}
      </nav>
      <Door key={show?.id ?? cinema.id} place={{ cinema: cinema.id, show: show?.id }} />
    </>
  );
}
