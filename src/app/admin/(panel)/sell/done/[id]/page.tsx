import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Paper, Print } from "@/admin/paper";
import { Head } from "@/admin/parts";
import { rupees } from "@/lib/site";
import { orderFull, ticketOf } from "@/server/orders";
import { requireAdmin } from "@/server/sessions";
import { getSite } from "@/server/site";

export const metadata: Metadata = { title: "Sold" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin("manager", "door");
  const [full, { name }] = await Promise.all([
    orderFull((await params).id, "id"),
    getSite(),
  ]);
  if (!full) notFound();
  return (
    <>
      <Head title="Sold">
        {full.order.total ? `${rupees(full.order.total)} received.` : "Free."}
      </Head>
      <div className="grid justify-items-start gap-6">
        <Paper ticket={ticketOf(full)} lines={full.order.lines} site={name.name} />
        <div className="flex flex-wrap gap-3">
          <Link href="/admin/sell" className="cta">
            Next customer
          </Link>
          <Print />
        </div>
      </div>
    </>
  );
}
