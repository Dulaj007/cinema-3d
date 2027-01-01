import Link from "next/link";
import type { ReactNode } from "react";

/** Title of a page of the admin panel, with its most important button. */
export function Head({
  title,
  children,
  side,
}: {
  title: string;
  children?: ReactNode;
  side?: ReactNode;
}) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
      <div className="max-w-2xl">
        <h1 className="text-4xl font-extrabold tracking-[-0.035em] md:text-5xl">
          {title}
        </h1>
        {children && <p className="text-soft mt-2.5 text-[16px]">{children}</p>}
      </div>
      {side}
    </div>
  );
}

export function Card({
  title,
  text,
  children,
  className = "",
}: {
  title?: string;
  text?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`bg-panel min-w-0 rounded-2xl p-5 md:rounded-3xl md:p-7 ${className}`}
    >
      {title && <h2 className="text-2xl">{title}</h2>}
      {text && (
        <p className="text-soft mt-1.5 max-w-2xl text-[15px] leading-relaxed">{text}</p>
      )}
      {children && <div className={title || text ? "mt-5" : ""}>{children}</div>}
    </section>
  );
}

const tones = {
  good: "bg-[#63d68f24] text-[#8ff0b4]",
  warn: "bg-[#ffcf8a24] text-glow",
  bad: "bg-[#ea3a6c2e] text-[#ff9db6]",
  calm: "bg-raised text-soft",
};

export function Badge({
  tone = "calm",
  children,
}: {
  tone?: keyof typeof tones;
  children: ReactNode;
}) {
  return (
    <span
      className={`inline-block rounded-md px-2 py-0.5 text-[13px] font-medium whitespace-nowrap ${tones[tone]}`}
    >
      {children}
    </span>
  );
}

export const Nothing = ({ children }: { children: ReactNode }) => (
  <p className="text-soft border-line rounded-2xl border border-dashed p-6 text-center">
    {children}
  </p>
);

/** A row of round links, where one is chosen. Nothing when there is no choice. */
export const Chips = ({
  label,
  now,
  items,
}: {
  label: string;
  now: string;
  items: { key: string; label: string; href: string }[];
}) =>
  items.length > 1 && (
    <nav
      aria-label={label}
      className="no-scrollbar -mx-4 mb-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0"
    >
      {items.map(({ key, label, href }) => (
        <Link
          key={key}
          href={href}
          aria-current={key === now ? "page" : undefined}
          className="bg-panel text-soft aria-[current]:bg-text aria-[current]:text-night flex min-h-11 shrink-0 items-center rounded-full px-4.5 text-[15px] font-medium"
        >
          {label}
        </Link>
      ))}
    </nav>
  );

/** Which cinemas have it. Nothing to choose when there is only one. */
export const Cinemas = ({
  all,
  of = [],
  className = "",
}: {
  all: { id: string; name: string }[];
  /** Empty: all of them. */
  of?: string[];
  className?: string;
}) =>
  all.length > 1 ? (
    <fieldset className={className}>
      <legend className="mb-2 text-[15px] font-medium">In these cinemas</legend>
      <div className="grid gap-1">
        {all.map(({ id, name }) => (
          <label key={id} className="flex min-h-10 cursor-pointer items-center gap-3">
            <input
              type="checkbox"
              name={`cinema-${id}`}
              defaultChecked={!of.length || of.includes(id)}
              className="accent-ember size-5"
            />
            {name}
          </label>
        ))}
      </div>
    </fieldset>
  ) : (
    all[0] && <input type="hidden" name={`cinema-${all[0].id}`} value="on" />
  );
