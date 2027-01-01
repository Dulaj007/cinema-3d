import { Plus } from "lucide-react";
import { asc } from "drizzle-orm";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Do } from "@/admin/form";
import { Badge, Head, Nothing } from "@/admin/parts";
import { db } from "@/db";
import { foods } from "@/db/schema";
import { rupees } from "@/lib/site";
import { requireAdmin } from "@/server/sessions";
import { switchFood } from "./actions";

export const metadata: Metadata = { title: "Food" };

export default async function Page() {
  await requireAdmin("manager");
  const menu = await (
    await db()
  )
    .select()
    .from(foods)
    .orderBy(asc(foods.sort), asc(foods.name));
  return (
    <>
      <Head
        title="Food"
        side={
          <Link href="/admin/food/new" className="cta">
            <Plus className="size-5" aria-hidden /> Add something
          </Link>
        }
      >
        Visitors order it with their seats and pick it up at the counter.
      </Head>
      {menu.length ? (
        <ul className="bg-panel divide-line divide-y rounded-2xl">
          {menu.map((food) => (
            <li key={food.id} className="flex items-center gap-4 py-3 pr-4 pl-3">
              <Link
                href={`/admin/food/${food.id}`}
                className="hover:text-glow flex min-w-0 flex-1 items-center gap-4"
              >
                {food.picture ? (
                  <Image
                    src={food.picture}
                    alt=""
                    width={900}
                    height={900}
                    sizes="64px"
                    className={`size-16 shrink-0 rounded-xl object-cover ${food.active ? "" : "opacity-40"}`}
                  />
                ) : (
                  <span className="bg-raised size-16 shrink-0 rounded-xl" />
                )}
                <span className="min-w-0">
                  <span className="font-display block truncate text-lg font-semibold">
                    {food.name}
                  </span>
                  <span className="text-soft block text-[15px] tabular-nums">
                    {rupees(food.price)}
                    {food.kind && `, ${food.kind}`}
                  </span>
                </span>
              </Link>
              {!food.active ? (
                <Badge tone="bad">Sold out</Badge>
              ) : (
                food.sample && (
                  <span className="hidden sm:block">
                    <Badge tone="warn">Sample</Badge>
                  </span>
                )
              )}
              <Do
                action={switchFood}
                values={{ id: food.id, to: food.active ? "off" : "on" }}
              >
                {food.active ? "Mark sold out" : "Back again"}
              </Do>
            </li>
          ))}
        </ul>
      ) : (
        <Nothing>Nothing on the menu. Then the site does not talk about food.</Nothing>
      )}
    </>
  );
}
