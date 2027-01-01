import type { Metadata } from "next";
import Link from "next/link";
import { Ladder, Trend } from "@/admin/charts";
import { Card, Chips, Head, Nothing } from "@/admin/parts";
import { requireAdmin } from "@/server/sessions";
import { numbers } from "@/server/visits";

export const metadata: Metadata = { title: "Numbers" };

const PERIODS = [7, 30, 90];
const say = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, ",");

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ days?: string; film?: string }>;
}) {
  await requireAdmin("manager");
  const asked = await searchParams;
  const days = PERIODS.find((n) => String(n) === asked.days) ?? 30;
  const { visitors, people, days: perDay, films } = await numbers(days, asked.film);
  const film = films.find(({ slug }) => slug === asked.film);
  const href = (values: { days?: number; film?: string }) =>
    `/admin/numbers?${new URLSearchParams({
      days: String(values.days ?? days),
      ...((values.film ?? asked.film) && { film: values.film ?? asked.film ?? "" }),
    })}`;
  const [looked, , , , booked] = people;
  const figures = [
    { label: film ? "People who looked at it" : "Visitors", value: say(visitors) },
    { label: "Got tickets", value: say(booked) },
    {
      label: "Of 100 who look at a film, so many book",
      value: looked ? String(Math.round((booked / looked) * 100)) : "–",
    },
  ];
  return (
    <>
      <Head title={film?.title ?? "Numbers"}>
        How many people look at a film, and how far they get. Only visitors who have said
        yes are counted, so there are more of them in truth.
      </Head>
      <div className="flex flex-wrap items-start justify-between gap-x-6">
        <Chips
          label="Period"
          now={String(days)}
          items={PERIODS.map((n) => ({
            key: String(n),
            label: `${n} days`,
            href: href({ days: n }),
          }))}
        />
        {asked.film && (
          <Link href={`/admin/numbers?days=${days}`} className="ghost mb-4 min-h-11">
            All films
          </Link>
        )}
      </div>
      {visitors || films.length ? (
        <div className="grid items-start gap-4 md:gap-5 xl:grid-cols-2">
          <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:gap-5 xl:col-span-2">
            {figures.map(({ label, value }, i) => (
              <div
                key={label}
                className={`bg-panel flex flex-col-reverse justify-end rounded-2xl p-5 md:rounded-3xl md:p-7 ${i === 2 ? "max-sm:col-span-2" : ""}`}
              >
                <dt className="text-soft mt-1 text-[15px]">{label}</dt>
                <dd className="text-4xl font-semibold tracking-tight">{value}</dd>
              </div>
            ))}
          </dl>
          <Card title="How far they get">
            <Ladder people={people} />
          </Card>
          <Card title={film ? "People who looked at it, per day" : "Visitors per day"}>
            <Trend days={perDay} />
          </Card>
          {!asked.film && (
            <Card title="Film by film" className="xl:col-span-2">
              {films.length ? (
                <div className="-mx-5 overflow-x-auto px-5 md:-mx-7 md:px-7">
                  <table className="w-full min-w-[44rem] text-[15px] tabular-nums">
                    <thead className="text-faint">
                      <tr>
                        <th scope="col" className="py-2 text-left font-medium">
                          Film
                        </th>
                        {[
                          "Looked",
                          "Time",
                          "Seats",
                          "Payment",
                          "Tickets",
                          "Seats sold, all orders",
                        ].map((name) => (
                          <th
                            key={name}
                            scope="col"
                            className="py-2 pl-4 text-right font-medium"
                          >
                            {name}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-line divide-y">
                      {films.map(({ slug, title, people, seats }) => (
                        <tr key={slug}>
                          <th scope="row" className="text-left font-medium">
                            <Link
                              href={href({ film: slug })}
                              className="hover:text-glow block py-3"
                            >
                              {title}
                            </Link>
                          </th>
                          {[...people, seats].map((n, i) => (
                            <td
                              key={i}
                              className={`py-3 pl-4 text-right ${n ? "" : "text-faint"}`}
                            >
                              {say(n)}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <Nothing>Nobody has looked at a film yet.</Nothing>
              )}
            </Card>
          )}
        </div>
      ) : (
        <Nothing>
          Nothing is counted yet. The first visitor who says yes will be here.
        </Nothing>
      )}
    </>
  );
}
