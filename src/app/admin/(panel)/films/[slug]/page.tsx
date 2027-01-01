import { ExternalLink } from "lucide-react";
import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FilmForm } from "@/admin/film-form";
import { Do } from "@/admin/form";
import { Head } from "@/admin/parts";
import { db } from "@/db";
import { films } from "@/db/schema";
import { canUseTmdb } from "@/server/lookup";
import { requireAdmin } from "@/server/sessions";
import { removeFilm } from "../actions";

export const metadata: Metadata = { title: "Film" };

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ added?: string }>;
}) {
  await requireAdmin("manager");
  const [{ slug }, { added }] = await Promise.all([params, searchParams]);
  const [film] = await (await db()).select().from(films).where(eq(films.slug, slug));
  if (!film) notFound();
  return (
    <>
      <Head
        title={film.title}
        side={
          <a href={`/movies/${slug}`} target="_blank" className="ghost">
            <ExternalLink className="size-[18px]" aria-hidden /> On the site
          </a>
        }
      >
        {added && "The film is on the site now."}
      </Head>
      <FilmForm key={slug} film={film} tmdb={canUseTmdb()} />
      <div className="mt-8">
        <Do action={removeFilm} values={{ slug }} sure={`Remove ${film.title}?`}>
          Remove this film
        </Do>
      </div>
    </>
  );
}
