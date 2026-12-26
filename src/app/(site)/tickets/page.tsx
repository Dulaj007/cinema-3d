import type { Metadata } from "next";
import { Heading } from "@/components/sections";
import { MyTickets } from "@/components/ticket";

export const metadata: Metadata = {
  title: "My tickets",
  description:
    "Your tickets with seats, QR code and calendar entry, saved on this phone.",
  robots: { index: false },
};

export default function Page() {
  return (
    <div className="wrap pt-10 md:pt-16">
      <Heading as="h1" title="My tickets" />
      <MyTickets />
    </div>
  );
}
