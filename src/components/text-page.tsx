import type { ReactNode } from "react";
import { Heading } from "./sections";

export function TextPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="wrap pt-10 md:pt-16">
      <Heading as="h1" title={title} />
      <div className="text-soft [&_a]:text-text [&_a]:decoration-faint [&_h2]:text-text mt-8 max-w-2xl text-[17px] leading-relaxed [&_a]:underline [&_a]:underline-offset-4 [&_h2]:mt-9 [&_h2]:mb-2 [&_h2]:text-2xl [&_p+p]:mt-3">
        {children}
      </div>
    </div>
  );
}

/** Addresses in a text can be tapped. */
export const withLinks = (text: string): ReactNode =>
  text.split(/(https?:\/\/[^\s)]+|[\w.+-]+@[\w-]+\.[\w.]+\w)/).map((part, i) =>
    i % 2 ? (
      <a key={i} href={part.includes("://") ? part : `mailto:${part}`}>
        {part.replace(/^https?:\/\//, "")}
      </a>
    ) : (
      part
    ),
  );

/** Text from the admin panel: "## " starts a heading, an empty line a new paragraph. */
export function Words({ text }: { text: string }) {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line, i) =>
      line.startsWith("## ") ? (
        <h2 key={i}>{line.slice(3)}</h2>
      ) : (
        <p key={i}>{withLinks(line)}</p>
      ),
    );
}
