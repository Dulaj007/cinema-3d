import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { asc } from "drizzle-orm";
import { FoodForm } from "@/admin/food-form";
import { Do } from "@/admin/form";
import { Head } from "@/admin/parts";
import { db } from "@/db";
import { cinemas, foods } from "@/db/schema";
import { requireAdmin } from "@/server/sessions";
import { removeFood } from "../actions";

export const metadata: Metadata = { title: "Snacks" };

/** /admin/food/new starts a new one. */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin("manager");
  const { id } = await params;
  const database = await db();
  const [menu, places] = await Promise.all([
    database.select().from(foods),
    database
      .select({ id: cinemas.id, name: cinemas.name })
      .from(cinemas)
      .orderBy(asc(cinemas.sort), asc(cinemas.name)),
  ]);
  const food = menu.find((one) => one.id === id);
  if (!food && id !== "new") notFound();
  return (
    <>
      <Head title={food?.name ?? "New on the menu"} />
      <FoodForm
        key={id}
        food={food}
        cinemas={places}
        kinds={[...new Set(menu.map(({ kind }) => kind))].filter(Boolean)}
      />
      {food && (
        <div className="mt-8">
          <Do
            action={removeFood}
            values={{ id }}
            sure={`Take ${food.name} off the menu? Tickets that are sold keep it.`}
          >
            Remove it
          </Do>
        </div>
      )}
    </>
  );
}
