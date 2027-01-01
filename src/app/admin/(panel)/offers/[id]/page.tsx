import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { Do } from "@/admin/form";
import { OfferForm } from "@/admin/offer-form";
import { Head } from "@/admin/parts";
import { db } from "@/db";
import { cinemas, offers } from "@/db/schema";
import { requireAdmin } from "@/server/sessions";
import { removeOffer } from "../actions";

export const metadata: Metadata = { title: "Offer" };

/** /admin/offers/new starts a new one. */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin("manager");
  const { id } = await params;
  const database = await db();
  const [[offer], places] = await Promise.all([
    database.select().from(offers).where(eq(offers.id, id)),
    database
      .select({ id: cinemas.id, name: cinemas.name })
      .from(cinemas)
      .orderBy(asc(cinemas.sort), asc(cinemas.name)),
  ]);
  if (!offer && id !== "new") notFound();
  return (
    <>
      <Head title={offer?.title ?? "New offer"} />
      <OfferForm key={id} offer={offer} cinemas={places} />
      {offer && (
        <div className="mt-8">
          <Do
            action={removeOffer}
            values={{ id }}
            sure={`Remove ${offer.title}? Orders that have used it stay as they are.`}
          >
            Remove this offer
          </Do>
        </div>
      )}
    </>
  );
}
