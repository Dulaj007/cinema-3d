import { desc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Do } from "@/admin/form";
import { HallForm } from "@/admin/hall-form";
import { Head } from "@/admin/parts";
import { db } from "@/db";
import { cinemas, films, halls } from "@/db/schema";
import { getFilms } from "@/server/programme";
import { requireAdmin } from "@/server/sessions";
import { removeHall } from "../../cinemas/actions";

export const metadata: Metadata = { title: "Hall" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const database = await db();
  const [[row], shown, [latest]] = await Promise.all([
    database
      .select({ hall: halls, cinema: cinemas.name })
      .from(halls)
      .innerJoin(cinemas, eq(halls.cinema, cinemas.id))
      .where(eq(halls.id, id)),
    getFilms(),
    database.select().from(films).orderBy(desc(films.release)).limit(1),
  ]);
  if (!row) notFound();
  const { hall, cinema } = row;
  return (
    <>
      <Head title={hall.name}>
        <Link
          href={`/admin/cinemas/${hall.cinema}`}
          className="hover:text-text underline underline-offset-4"
        >
          {cinema}
        </Link>
      </Head>
      {/* Any film with a picture will do for the screen. */}
      <HallForm
        key={id}
        hall={hall}
        film={shown.find((film) => film.screen && film.release) ?? shown[0] ?? latest}
      />
      <div className="mt-8">
        <Do action={removeHall} values={{ id }} sure={`Remove ${hall.name}?`}>
          Remove this hall
        </Do>
      </div>
    </>
  );
}
