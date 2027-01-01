import { Plus } from "lucide-react";
import type { Metadata } from "next";
import { Heading } from "@/components/sections";
import { withLinks } from "@/components/text-page";
import { questions, servingText } from "@/lib/site";
import { getMenu } from "@/server/extras";
import { getSite } from "@/server/site";

export async function generateMetadata(): Promise<Metadata> {
  const { name } = await getSite();
  return {
    title: "Questions and answers",
    description: `Seats, tickets, couple boxes and everything else that people ask ${name.name}.`,
    alternates: { canonical: "/help" },
  };
}

export default async function Page() {
  const [{ pages, food }, menu] = await Promise.all([getSite(), getMenu()]);
  const asked = [
    ...questions(pages.questions),
    // Follows the settings by itself, so that it is never wrong.
    ...(menu.length
      ? [
          {
            question: `${food.name}: how does it work?`,
            answer: `Add them to your booking after you pick your seats. ${servingText(food)}`,
          },
        ]
      : []),
  ];
  return (
    <div className="wrap pt-10 md:pt-16">
      <Heading as="h1" title="Good questions" />
      <div className="divide-line border-line mt-8 max-w-3xl divide-y border-y">
        {asked.map(({ question, answer }) => (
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
            <p className="text-soft max-w-2xl pb-6 text-[17px] leading-relaxed whitespace-pre-line">
              {withLinks(answer)}
            </p>
          </details>
        ))}
      </div>
    </div>
  );
}
