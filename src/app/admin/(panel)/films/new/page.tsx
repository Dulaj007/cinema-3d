import type { Metadata } from "next";
import { FilmForm } from "@/admin/film-form";
import { Head } from "@/admin/parts";
import { canUseTmdb } from "@/server/lookup";
import { requireAdmin } from "@/server/sessions";

export const metadata: Metadata = { title: "New film" };

export default async function Page() {
  await requireAdmin("manager");
  return (
    <>
      <Head title="New film" />
      <FilmForm tmdb={canUseTmdb()} />
    </>
  );
}
