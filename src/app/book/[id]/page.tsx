import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Booking } from "@/components/booking/booking";
import { filmBySlug } from "@/data/films";
import { findShow } from "@/lib/shows";
import { clock, monthDay, rightNow, weekday } from "@/lib/time";

type Props = { params: Promise<{ id: string }> };

// Built when somebody asks for a show for the first time, and kept for an hour.
export const revalidate = 3600;
export const generateStaticParams = () => [];

async function load({ params }: Props) {
  const show = findShow((await params).id);
  const film = show && filmBySlug(show.film);
  if (!show || !film) notFound();
  return { show, film };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { show, film } = await load(props);
  return {
    title: `Seats for ${film.title}, ${weekday(show.day)} ${monthDay(show.day)}, ${clock(show.time)}`,
    robots: { index: false },
  };
}

export default async function Page(props: Props) {
  const { show, film } = await load(props);
  return <Booking show={show} film={film} now={rightNow()} />;
}
