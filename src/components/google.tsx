"use client";

import { useState } from "react";
import { useSite } from "./site";

/** The sign that Google asks for on every button like this. */
const Sign = () => (
  <svg viewBox="0 0 48 48" className="size-5" aria-hidden>
    <path
      fill="#ea4335"
      d="M24 9.5c3.5 0 6.7 1.2 9.2 3.6l6.9-6.9C35.9 2.4 30.5 0 24 0 14.6 0 6.5 5.4 2.6 13.2l8 6.2C12.4 13.7 17.7 9.5 24 9.5z"
    />
    <path
      fill="#4285f4"
      d="M47 24.6c0-1.6-.2-3.1-.4-4.6H24v9h12.9c-.6 3-2.2 5.5-4.8 7.2l7.7 6c4.5-4.2 7.2-10.4 7.2-17.6z"
    />
    <path
      fill="#fbbc05"
      d="M10.5 28.6c-.5-1.5-.8-3-.8-4.6s.3-3.1.8-4.6l-8-6.2C1 16.5 0 20.1 0 24s1 7.5 2.6 10.8l7.9-6.2z"
    />
    <path
      fill="#34a853"
      d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.7-6c-2.2 1.5-4.9 2.3-8.2 2.3-6.3 0-11.6-4.2-13.5-9.9l-7.9 6.2C6.5 42.6 14.6 48 24 48z"
    />
  </svg>
);

export const googleButton =
  "inline-flex min-h-12 items-center justify-center gap-3 rounded-full bg-white px-6 font-medium text-[#1f1f1f] transition-colors hover:bg-[#e8e8e8]";

/** Signs up and signs in, which is the same with Google. */
export function GoogleButton({
  to = "/profile",
  admin,
}: {
  to?: string;
  admin?: boolean;
}) {
  const { google } = useSite();
  const [asked, setAsked] = useState(false);
  const inside = (
    <>
      <Sign /> Continue with Google
    </>
  );
  if (google)
    return (
      // A route that leaves the site, so nothing may be loaded ahead.
      <a
        href={`/api/google?${new URLSearchParams({ to, ...(admin && { for: "admin" }) })}`}
        className={googleButton}
      >
        {inside}
      </a>
    );
  return (
    <div>
      <button type="button" onClick={() => setAsked(true)} className={googleButton}>
        {inside}
      </button>
      {asked && (
        <p role="status" className="text-soft mt-3 max-w-sm text-[15px]">
          This is a demo, and Google is not connected yet. Everything here stays on this
          phone until then.
        </p>
      )}
    </div>
  );
}
