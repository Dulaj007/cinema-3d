import type { ReactNode } from "react";
import { Mark } from "@/components/logo";

/** The quiet page around signing in. */
export function Front({
  title,
  text,
  children,
}: {
  title: string;
  text?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <main
      id="main"
      className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-5 py-12"
    >
      <Mark id="front" className="size-12" />
      <h1 className="mt-6 text-4xl font-extrabold tracking-[-0.035em]">{title}</h1>
      {text && <div className="text-soft mt-3 text-[16px] leading-relaxed">{text}</div>}
      {children && <div className="mt-7">{children}</div>}
    </main>
  );
}
