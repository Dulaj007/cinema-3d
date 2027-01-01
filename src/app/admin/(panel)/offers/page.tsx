import { Plus } from "lucide-react";
import { asc } from "drizzle-orm";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Badge, Head, Nothing } from "@/admin/parts";
import { db } from "@/db";
import { offers } from "@/db/schema";
import { cutName, rulesOf } from "@/lib/extras";
import { dayAt, rightNow } from "@/lib/time";
import { usesOf } from "@/server/extras";
import { requireAdmin } from "@/server/sessions";

export const metadata: Metadata = { title: "Offers" };

export default async function Page() {
  await requireAdmin("manager");
  const today = dayAt(rightNow());
  const all = await (
    await db()
  )
    .select()
    .from(offers)
    .orderBy(asc(offers.sort), asc(offers.title));
  const uses = await usesOf(all.map(({ id }) => id));
  return (
    <>
      <Head
        title="Offers"
        side={
          <Link href="/admin/offers/new" className="cta">
            <Plus className="size-5" aria-hidden /> Add an offer
          </Link>
        }
      >
        When more than one fits, the visitor gets the one that saves most. They are never
        added up.
      </Head>
      {all.length ? (
        <ul className="grid gap-3 md:grid-cols-2 md:gap-4">
          {all.map((offer) => {
            const n = uses.get(offer.id) ?? 0;
            const over = offer.last && offer.last < today;
            const words = [cutName(offer), ...rulesOf(offer, today)].filter(Boolean);
            return (
              <li key={offer.id} className="min-w-0">
                <Link
                  href={`/admin/offers/${offer.id}`}
                  className="bg-panel hover:bg-raised flex h-full items-center gap-4 rounded-2xl p-3 pr-5 transition-colors"
                >
                  {offer.picture ? (
                    <Image
                      src={offer.picture}
                      alt=""
                      width={1600}
                      height={900}
                      sizes="128px"
                      className="h-20 w-28 shrink-0 rounded-xl object-cover"
                    />
                  ) : (
                    <span className="bg-raised h-20 w-28 shrink-0 rounded-xl" />
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="font-display block truncate text-lg font-semibold">
                      {offer.title}
                    </span>
                    {words.length > 0 && (
                      <span className="text-soft block text-[15px]">
                        {words.join(", ")}
                      </span>
                    )}
                    <span className="text-faint block text-[14px]">
                      {offer.code && `${offer.code}, `}
                      {offer.cut === "none"
                        ? "only words"
                        : n
                          ? `used ${n === 1 ? "once" : `${n} times`}`
                          : "not used yet"}
                      {offer.most > 0 && ` of ${offer.most}`}
                    </span>
                  </span>
                  {over ? (
                    <Badge>Over</Badge>
                  ) : offer.state === "off" ? (
                    <Badge>Off</Badge>
                  ) : offer.most > 0 && n >= offer.most ? (
                    <Badge>Used up</Badge>
                  ) : offer.sample ? (
                    <Badge tone="warn">Sample</Badge>
                  ) : offer.state === "secret" ? (
                    <Badge tone="good">With the code</Badge>
                  ) : (
                    <Badge tone="good">On the site</Badge>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <Nothing>No offers yet.</Nothing>
      )}
    </>
  );
}
