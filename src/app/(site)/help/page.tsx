import { Plus } from "lucide-react";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Heading } from "@/components/sections";
import { PREVIEW, PRICES, cinema, rupees } from "@/data/cinema";

export const metadata: Metadata = {
  title: "Questions and answers",
  description: `Seats, tickets, couple boxes and how to reach ${cinema.name} in ${cinema.town}.`,
  alternates: { canonical: "/help" },
};

const phone = <a href={cinema.phone.href}>{cinema.phone.label}</a>;
const questions: [question: string, answer: ReactNode][] = [
  ...(PREVIEW
    ? ([
        [
          "Can I buy a real ticket here?",
          <>
            Not yet. This site is a preview: times and taken seats are samples, and
            nothing is paid. For a real ticket please call {phone}.
          </>,
        ],
      ] as [string, ReactNode][])
    : []),
  [
    "Which seats are the best?",
    "Rows C to F, near the middle. The screen fills a good part of your view there and you do not have to look up. Tap “Best” on the seat map and it finds free ones next to each other.",
  ],
  [
    "What is a couple box?",
    `Two seats behind low walls of your own, at the back of the hall and higher than all other rows. A box costs ${rupees(PRICES.box)} and is always sold as a whole.`,
  ],
  [
    "How much is a ticket for a child?",
    `${rupees(PRICES.child)} in rows C to K. In a couple box every seat costs the same.`,
  ],
  [
    "Where is my ticket?",
    "On the phone that you booked with, under “My tickets”. Show the code at the entrance.",
  ],
  [
    "Can I change or cancel?",
    <>Please call {phone}. We need the code of your ticket, it starts with ML.</>,
  ],
  [
    "I cannot use stairs. Can I come?",
    <>
      The hall is on the 3rd floor. Please call {phone} before you come and ask about the
      way up.
    </>,
  ],
];

export default function Page() {
  return (
    <div className="wrap pt-10 md:pt-16">
      <Heading as="h1" title="Good questions" />
      <div className="divide-line border-line mt-8 max-w-3xl divide-y border-y">
        {questions.map(([question, answer]) => (
          <details
            key={question}
            className="group [&_a]:text-text [&_a]:underline [&_a]:underline-offset-4"
          >
            <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-5 text-lg font-medium [&::-webkit-details-marker]:hidden">
              {question}
              <Plus
                className="text-ember size-5 shrink-0 transition-transform duration-300 group-open:rotate-45"
                aria-hidden
              />
            </summary>
            <p className="text-soft max-w-2xl pb-6 text-[17px] leading-relaxed">
              {answer}
            </p>
          </details>
        ))}
      </div>
    </div>
  );
}
