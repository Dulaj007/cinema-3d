"use client";

import { MapPin, MessageCircle, Phone } from "lucide-react";
import { tel } from "@/lib/site";
import { Hills } from "./hills";
import { Heading } from "./sections";
import { useCinema } from "./site";

/** Ways to reach the chosen cinema. What is not known has no button. */
export function Contact({ small }: { small?: boolean }) {
  const { directions, phone, whatsapp } = useCinema();
  const size = small ? "min-h-11 px-4 text-[15px]" : "";
  const icon = small ? "size-4" : "size-[18px]";
  return (
    <div className={`flex flex-wrap ${small ? "gap-2" : "gap-2.5"}`}>
      {directions && (
        <a href={directions} className={small ? `ghost ${size}` : "cta"}>
          <MapPin className={small ? icon : "size-5"} aria-hidden /> Directions
        </a>
      )}
      {phone && (
        <a href={tel(phone)} className={`ghost ${size}`}>
          <Phone className={icon} aria-hidden /> {phone}
        </a>
      )}
      {whatsapp && (
        <a href={whatsapp} className={`ghost ${size}`}>
          <MessageCircle className={icon} aria-hidden /> WhatsApp
        </a>
      )}
    </div>
  );
}

export function GettingHere({
  title,
  text,
  as,
}: {
  title: string;
  text: string;
  as?: "h1" | "h2";
}) {
  const { short, town, address } = useCinema();
  return (
    <div className="relative isolate overflow-hidden rounded-3xl bg-[#1d1323] px-5 pt-9 pb-40 md:px-12 md:pt-14 md:pb-52">
      <Hills className="bottom-0 -z-10 h-64 md:h-96" />
      <Heading as={as} title={title}>
        <span className="text-text block">
          {[short, ...address].filter(Boolean).join(", ") || town}
        </span>
        {text}
      </Heading>
      <div className="mt-7">
        <Contact />
      </div>
    </div>
  );
}

/** Phone and email of the chosen cinema, large enough to tap. */
export function Talk() {
  const { name, phone, email } = useCinema();
  const entries = [
    [name, phone, tel(phone)],
    ["Email", email, `mailto:${email}`],
  ].filter(([, value]) => value);
  return (
    <dl className="mt-7 grid gap-x-12 gap-y-7 text-[17px] md:grid-cols-2">
      {entries.map(([label, value, href]) => (
        <div key={label}>
          <dt className="text-faint">{label}</dt>
          <dd className="mt-1">
            <a
              href={href}
              className="font-display hover:text-glow text-2xl font-semibold break-words"
            >
              {value}
            </a>
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** The address below the sign in the footer. */
export function Address() {
  const { address } = useCinema();
  return <p className="text-soft mt-5 max-w-xs">{address.join(", ")}</p>;
}
