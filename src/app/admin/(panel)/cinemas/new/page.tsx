import type { Metadata } from "next";
import { CinemaForm } from "@/admin/cinema-form";
import { Head } from "@/admin/parts";
import { requireAdmin } from "@/server/sessions";

export const metadata: Metadata = { title: "Add a cinema" };

export default async function Page() {
  await requireAdmin();
  return (
    <>
      <Head title="Add a cinema">The halls come right after this.</Head>
      <CinemaForm />
    </>
  );
}
