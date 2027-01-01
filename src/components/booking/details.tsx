"use client";

import { Banknote, CreditCard, FlaskConical, Gift, Store } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import type { BookAnswer } from "@/app/book/[id]/actions";
import { useSite } from "@/components/site";
import { isMobile } from "@/lib/phone";
import { rupees } from "@/lib/site";
import type { Way } from "@/server/orders";

/** What somebody tells us about themselves, and how they pay. */
export interface Person {
  name: string;
  phone: string;
  email: string;
  way: Way | "cash" | "card" | "free";
}

const WAYS = {
  payhere: {
    icon: CreditCard,
    title: "Card or wallet",
    text: "Visa, Mastercard, Amex, eZ Cash, mCash, Genie and more, through PayHere.",
  },
  test: {
    icon: FlaskConical,
    title: "Test payment",
    text: "Shows how it works. Nothing is charged.",
  },
  counter: {
    icon: Store,
    title: "At the counter",
    text: "Your seats are kept for you. Pay when you come.",
  },
  cash: { icon: Banknote, title: "Cash", text: "" },
  card: { icon: CreditCard, title: "Card at the counter", text: "" },
  free: { icon: Gift, title: "Free", text: "Guests, or a seat that is broken." },
} as const;

const isEmail = (text: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(text);

export function Details({
  ways,
  total,
  known,
  till,
  onDone,
  children,
}: {
  ways: Way[];
  total: number;
  /** Between the name and the payment. */
  children?: ReactNode;
  known?: Partial<Person>;
  till?: boolean;
  onDone: (person: Person) => Promise<BookAnswer | void>;
}) {
  const { sample, sales } = useSite();
  const choices: (keyof typeof WAYS)[] = till
    ? ["cash", "card", "free"]
    : ways.filter((way) => way !== "phone");
  const [way, setWay] = useState<Person["way"]>(choices[0] ?? "phone");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const needsMail = way === "payhere";

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const [name, phone, email] = ["name", "phone", "email"].map((key) =>
      String(data.get(key) ?? "").trim(),
    );
    const found: Record<string, string> = {
      ...(!till && name.length < 2 && { name: "Please tell us your name." }),
      ...((!till || phone) &&
        !isMobile(phone) && {
          phone: "Please enter a Sri Lankan mobile number, for example 071 234 5678.",
        }),
      ...((needsMail || email) &&
        !isEmail(email) && {
          email: "Please enter your email address. The receipt goes there.",
        }),
    };
    setErrors(found);
    const wrong = Object.keys(found)[0];
    if (wrong)
      return form.current?.querySelector<HTMLInputElement>(`[name=${wrong}]`)?.focus();
    setBusy(true);
    const answer = await onDone({ name, phone, email, way }).catch(() => ({
      error: "There is no connection right now. Please try again.",
    }));
    if (answer && "error" in answer) {
      setErrors({ ...("fields" in answer ? answer.fields : {}), all: answer.error });
      setBusy(false);
    }
  }

  const fields = [
    {
      name: "name",
      label: "Name",
      type: "text",
      autoComplete: "name",
      inputMode: "text",
      note: "",
    },
    {
      name: "phone",
      label: "Mobile number",
      type: "tel",
      autoComplete: "tel",
      inputMode: "tel",
      note: way === "phone" || till ? "" : "Only if something changes.",
    },
    ...(way === "phone"
      ? []
      : ([
          {
            name: "email",
            label: needsMail || till ? "Email" : "Email, if you like",
            type: "email",
            autoComplete: "email",
            inputMode: "email",
            note: needsMail ? "For the receipt." : "",
          },
        ] as const)),
  ] as const;

  const label =
    way === "phone"
      ? "Make my sample ticket"
      : way === "counter" && total
        ? "Reserve my seats"
        : till
          ? way === "free"
            ? "Make the ticket"
            : `${rupees(total)} received`
          : total
            ? `Pay ${rupees(total)}`
            : "Get my tickets";

  return (
    <form ref={form} onSubmit={submit} noValidate className="max-w-md min-w-0">
      <h1 className="text-4xl md:text-5xl">
        {till ? "Sell at the counter" : "Who is coming?"}
      </h1>
      <div className="mt-6 grid gap-5">
        {fields.map(({ name, label, note, ...field }) => (
          <div key={name}>
            <label htmlFor={name} className="mb-1.5 block text-[15px] font-medium">
              {label}
              {till && <span className="text-faint font-normal">, if you like</span>}
            </label>
            <input
              id={name}
              name={name}
              {...field}
              defaultValue={known?.[name]}
              required={!till && (name !== "email" || needsMail)}
              aria-invalid={Boolean(errors[name])}
              aria-describedby={errors[name] || note ? `${name}-note` : undefined}
              className="border-strong bg-panel aria-invalid:border-rose h-13 w-full rounded-xl border px-4 text-[17px] outline-offset-0"
            />
            {(errors[name] || note) && (
              <p
                id={`${name}-note`}
                className={`mt-1.5 text-[14.5px] ${errors[name] ? "text-[#ff8ba5]" : "text-faint"}`}
              >
                {errors[name] || note}
              </p>
            )}
          </div>
        ))}
      </div>
      {children}
      {choices.length > 0 && (total > 0 || till) && (
        <fieldset className="mt-7">
          <legend className="mb-2 text-[15px] font-medium">How do you pay?</legend>
          <div className="grid gap-2">
            {choices.map((key) => {
              const { icon: Icon, title, text } = WAYS[key];
              return (
                <label
                  key={key}
                  className="border-strong has-checked:border-ember has-checked:bg-raised flex cursor-pointer items-center gap-4 rounded-2xl border px-4 py-3.5 transition-colors has-focus-visible:outline-2"
                >
                  <input
                    type="radio"
                    name="way"
                    value={key}
                    checked={way === key}
                    onChange={() => setWay(key)}
                    className="accent-ember size-5 shrink-0"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{title}</span>
                    {text && (
                      <span className="text-soft block text-[14px] leading-snug">
                        {text}
                      </span>
                    )}
                  </span>
                  <Icon
                    className="text-soft size-6 shrink-0"
                    strokeWidth={1.6}
                    aria-hidden
                  />
                </label>
              );
            })}
          </div>
        </fieldset>
      )}
      {errors.all && (
        <p role="alert" className="mt-5 text-[15px] text-[#ff8ba5]">
          {errors.all}
        </p>
      )}
      <button type="submit" disabled={busy} className="cta mt-7 w-full" aria-busy={busy}>
        {busy ? "One moment…" : label}
      </button>
      {way === "phone" ? (
        <p className="text-soft mt-4 text-[14.5px] leading-relaxed">
          This is a demo. Nothing is paid or reserved, and your details do not leave this
          phone.
        </p>
      ) : sample ? (
        <p className="text-soft mt-4 text-[14.5px] leading-relaxed">
          This is a demo. No money is taken, and the ticket is not valid for entry.
        </p>
      ) : (
        !till &&
        sales.rules && (
          <p className="text-soft mt-4 text-[14.5px] leading-relaxed">{sales.rules}</p>
        )
      )}
    </form>
  );
}
