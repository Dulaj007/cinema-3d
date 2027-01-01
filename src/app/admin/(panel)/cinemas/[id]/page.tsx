import { ChevronRight } from "lucide-react";
import { asc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CinemaForm } from "@/admin/cinema-form";
import { Do, Form, Submit, Text } from "@/admin/form";
import { Badge, Card, Head } from "@/admin/parts";
import { db } from "@/db";
import { cinemas, halls } from "@/db/schema";
import { layoutOf } from "@/hall/layout";
import { requireAdmin } from "@/server/sessions";
import { addHall, removeCinema } from "../actions";

export const metadata: Metadata = { title: "Cinema" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const database = await db();
  const [[cinema], rooms] = await Promise.all([
    database.select().from(cinemas).where(eq(cinemas.id, id)),
    database
      .select()
      .from(halls)
      .where(eq(halls.cinema, id))
      .orderBy(asc(halls.sort), asc(halls.name)),
  ]);
  if (!cinema) notFound();
  return (
    <>
      <Head title={cinema.name}>{cinema.sample && "An example, it does not exist."}</Head>
      <Card title="Halls" className="mb-4 md:mb-5">
        <ul className="divide-line divide-y">
          {rooms.map((room) => (
            <li key={room.id}>
              <Link
                href={`/admin/halls/${room.id}`}
                className="hover:text-glow flex min-h-14 items-center justify-between gap-4 py-2"
              >
                <span className="font-medium">
                  {room.name}
                  <span className="text-soft font-normal">
                    , {layoutOf(room.plan).seats.length} seats
                  </span>
                </span>
                <span className="flex items-center gap-2">
                  {!room.active && <Badge tone="warn">Not open yet</Badge>}
                  <ChevronRight className="text-faint size-5" aria-hidden />
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <Form action={addHall} className="mt-4 flex flex-wrap items-start gap-3">
          <input type="hidden" name="cinema" value={id} />
          <Text
            name="name"
            label="Name of a new hall"
            placeholder={`Hall ${rooms.length + 1}`}
            className="w-56"
          />
          <Submit quiet className="mt-7.5 min-h-12">
            Add and draw it
          </Submit>
        </Form>
      </Card>
      <CinemaForm key={id} cinema={cinema} />
      <div className="mt-8">
        <Do action={removeCinema} values={{ id }} sure={`Remove ${cinema.name}?`}>
          Remove this cinema
        </Do>
      </div>
    </>
  );
}
