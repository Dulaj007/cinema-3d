import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/logo";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <main
      id="main"
      className="wrap grid flex-1 place-content-center justify-items-center gap-6 py-20 text-center"
    >
      <Logo id="lost" large />
      <h1 className="text-5xl font-extrabold md:text-7xl">Lost in the mist.</h1>
      <p className="text-soft max-w-md text-lg">
        This page does not exist, or the show is no longer on the programme.
      </p>
      <div className="flex flex-wrap justify-center gap-2.5">
        <Link href="/schedule" className="cta">
          See the times
        </Link>
        <Link href="/" className="ghost">
          Home
        </Link>
      </div>
    </main>
  );
}
