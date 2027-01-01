"use client";

import { ArrowLeft, Minus, Plus, Sparkles } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { HallView } from "@/components/hall-view";
import { Legend, SeatMap, shapeOf } from "@/components/seat-map";
import { useSite } from "@/components/site";
import { useNow } from "@/components/time";
import type { Prices } from "@/db/schema";
import { picture, type Film } from "@/lib/film";
import { layoutOf, viewFrom, type Plan, type Seat } from "@/hall/layout";
import { isMobile } from "@/lib/phone";
import {
  MAX_PARTY,
  around,
  bill,
  change,
  complete,
  people,
  seatNames,
  tap,
  together,
  type Party,
} from "@/lib/seats";
import { isOver, type Show } from "@/lib/shows";
import { rupees } from "@/lib/site";
import { keepTicket, newCode, useTickets } from "@/lib/tickets";
import { clock, dayAt, dayName } from "@/lib/time";

/** Seats, then a name, then the ticket. Works with one thumb. */
export function Booking({
  show,
  film,
  hall,
  prices,
  sold,
  now: server,
}: {
  show: Show;
  film: Film;
  hall: { name: string; plan: Plan };
  prices: Prices;
  /** Seats that somebody else has. */
  sold: string[];
  now: number;
}) {
  const router = useRouter();
  const now = useNow(server);
  const tickets = useTickets();
  const { sample, cinemas } = useSite();
  const cinema = cinemas.find(({ id }) => id === show.cinema) ?? cinemas[0];
  const layout = layoutOf(hall.plan);
  const taken = useMemo(() => {
    const set = new Set(sold);
    for (const ticket of tickets ?? [])
      if (ticket.show === show.id) ticket.seats.forEach((id) => set.add(id));
    return set;
  }, [show, sold, tickets]);

  const [party, setParty] = useState<Party>({ adults: 2, children: 0 });
  // Two good seats are chosen already, so the fastest booking is a single tap.
  const [picked, setPicked] = useState<Seat[]>(() =>
    together({ adults: 2, children: 0 }, new Set(sold), layout),
  );
  const [step, setStep] = useState<"seats" | "name">("seats");
  const [done, setDone] = useState(false);
  const chosen = useMemo(
    () => (done ? picked : picked.filter((seat) => !taken.has(seat.id))),
    [done, picked, taken],
  );

  // The back button of the phone goes one step back, and not out of the booking.
  useEffect(() => {
    const back = () =>
      setStep(
        new URLSearchParams(location.search).get("step") === "name" ? "name" : "seats",
      );
    addEventListener("popstate", back);
    return () => removeEventListener("popstate", back);
  }, []);
  const next = () => {
    history.pushState(null, "", "?step=name");
    setStep("name");
    scrollTo(0, 0);
  };

  const count = people(party);
  const ready = complete(chosen, party);
  const { lines, total } = bill(chosen, party, prices);
  const first =
    chosen[Math.floor((chosen.length - 1) / 2)] ?? layout.seats[layout.seats.length >> 1];
  const view = viewFrom(first, layout.screen);
  const yours = useMemo(() => new Set(chosen.map((seat) => seat.id)), [chosen]);
  const missing = count - chosen.length;
  const when = `${dayName(show.day, dayAt(now))}, ${clock(show.time)}`;

  const resize = (who: keyof Party, by: number) => {
    const wanted = change(party, who, by);
    if (wanted === party) return;
    setParty(wanted);
    if (people(wanted) === count) return;
    // Stay where they are if the row has room, or go to the best place that has.
    const near = chosen.length ? around(chosen[0], wanted, taken, layout) : [];
    setPicked(complete(near, wanted) ? near : together(wanted, taken, layout));
  };

  function finish(name: string) {
    const code = newCode();
    setDone(true);
    keepTicket({
      code,
      show: show.id,
      film: {
        slug: film.slug,
        title: film.title,
        wide: picture(film, "wide"),
        accent: film.accent,
        focus: film.focus,
      },
      cinema,
      hall: hall.name,
      plan: hall.plan,
      sample,
      day: show.day,
      time: show.time,
      ends: show.ends,
      language: show.language,
      seats: chosen.map((seat) => seat.id),
      party,
      total,
      name,
    });
    router.push(`/tickets?new=${code}`);
  }

  if (isOver(show, now) && !done)
    return (
      <Shell film={film} when={when} language={show.language}>
        <div className="wrap grid flex-1 place-content-center justify-items-center gap-5 py-24 text-center">
          <h1 className="text-4xl">This show has started.</h1>
          <Link href={`/movies/${film.slug}`} className="cta">
            Other times
          </Link>
        </div>
      </Shell>
    );

  const summary = (
    <dl className="grid gap-2 text-[15px]">
      {lines.map((line) => (
        <div key={line.label} className="text-soft flex justify-between gap-4">
          <dt>
            {line.count} {line.label.toLowerCase()}
          </dt>
          <dd className="tabular-nums">{rupees(line.amount)}</dd>
        </div>
      ))}
      <div className="border-line flex items-baseline justify-between gap-4 border-t pt-3">
        <dt className="font-medium">Total</dt>
        <dd className="font-display text-2xl font-bold tabular-nums">{rupees(total)}</dd>
      </div>
    </dl>
  );

  return (
    <Shell
      film={film}
      when={when}
      language={show.language}
      onBack={step === "name" ? () => history.back() : undefined}
    >
      {step === "seats" ? (
        <div className="mx-auto grid w-full max-w-[96rem] flex-1 content-start lg:grid-cols-[1.35fr_1fr] lg:gap-8 lg:p-8 lg:pt-2">
          <h1 className="sr-only">Choose your seats for {film.title}</h1>
          <div className="sticky top-14 z-20 lg:static">
            <HallView
              film={film}
              layout={layout}
              seat={first}
              taken={taken}
              yours={yours}
              className="h-[clamp(9.5rem,29svh,17rem)] lg:h-[calc(100svh-8rem)] lg:rounded-3xl"
            >
              <p aria-live="polite" className="text-[15px] leading-tight">
                <span className="font-display text-lg font-bold">
                  {chosen.length ? view.label : "Pick a seat"}
                </span>
                {chosen.length > 0 && (
                  <span className="text-soft block text-[13px]">
                    {Math.round(view.distance)} m from the screen
                  </span>
                )}
              </p>
            </HallView>
          </div>
          <div className="lg:bg-panel flex flex-col px-2 pt-3 pb-40 lg:rounded-3xl lg:p-6">
            <div className="flex items-center justify-between gap-1 px-1.5">
              <Stepper
                label="Adults"
                value={party.adults}
                min={1}
                max={MAX_PARTY - party.children}
                onChange={(by) => resize("adults", by)}
              />
              <Stepper
                label="Children"
                value={party.children}
                min={0}
                max={MAX_PARTY - party.adults}
                onChange={(by) => resize("children", by)}
              />
              <button
                type="button"
                onClick={() => setPicked(together(party, taken, layout))}
                aria-label="Best seats"
                className="bg-raised flex min-h-11 items-center gap-1.5 rounded-full px-3.5 text-[14px] font-medium hover:bg-[#2c2535]"
              >
                <Sparkles className="text-glow size-4" aria-hidden /> Best
              </button>
            </div>
            <div
              className="mt-3 w-full self-center lg:mt-6 lg:max-w-[calc((100svh-24rem)*var(--shape))]"
              style={{ "--shape": shapeOf(layout) } as React.CSSProperties}
            >
              <SeatMap
                layout={layout}
                taken={taken}
                chosen={chosen}
                onTap={(seat) => setPicked(tap(seat, chosen, party, taken, layout))}
              />
            </div>
            <div className="mt-3 lg:mt-5">
              <Legend boxes={layout.rows.some((row) => row.kind === "box")} />
            </div>
            <div className="border-line fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-4 border-t bg-[#15111af7] px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:static lg:mt-6 lg:border-0 lg:bg-transparent lg:px-0 lg:pt-2 lg:pb-0">
              <p aria-live="polite" className="min-w-0 leading-tight">
                <span className="text-soft block truncate text-[15px]">
                  {chosen.length ? seatNames(chosen) : "No seat yet"}
                </span>
                <span className="font-display text-2xl font-bold tabular-nums">
                  {rupees(ready ? total : 0)}
                </span>
              </p>
              <button
                type="button"
                disabled={!ready}
                onClick={next}
                className="cta shrink-0"
              >
                {ready ? "Continue" : `Pick ${missing} more`}
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="wrap grid flex-1 content-start gap-8 pt-6 pb-16 md:grid-cols-[1fr_22rem] md:gap-16 md:pt-14">
          <NameForm onDone={finish} />
          <aside className="order-first md:order-none">
            <div className="bg-panel flex gap-4 rounded-2xl p-4 md:block md:p-5">
              <Image
                src={picture(film, "poster")}
                alt=""
                width={720}
                height={1080}
                sizes="(max-width: 767px) 84px, 320px"
                className="aspect-2/3 w-20 shrink-0 self-start rounded-lg object-cover md:aspect-video md:w-full md:object-top"
              />
              <div className="min-w-0 flex-1 md:mt-5">
                <p className="font-display text-xl font-bold">{film.title}</p>
                <p className="text-soft mt-1 mb-4 text-[15px]">
                  {when}, {show.language}
                  <br />
                  {chosen.length === 1 ? "Seat" : "Seats"} {seatNames(chosen)}
                </p>
                {summary}
              </div>
            </div>
          </aside>
        </div>
      )}
    </Shell>
  );
}

function Shell({
  film,
  when,
  language,
  onBack,
  children,
}: {
  film: Film;
  when: string;
  language: string;
  onBack?: () => void;
  children: ReactNode;
}) {
  const { sample } = useSite();
  const back =
    "grid size-11 shrink-0 place-content-center rounded-full text-soft hover:text-text";
  return (
    <div
      className="flex min-h-dvh flex-col"
      style={{ "--accent": film.accent } as React.CSSProperties}
    >
      <header className="bg-night sticky top-0 z-30 flex h-14 items-center gap-1.5 px-1.5 lg:h-20 lg:px-6">
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to the seats"
            className={back}
          >
            <ArrowLeft className="size-5" />
          </button>
        ) : (
          <Link
            href={`/movies/${film.slug}`}
            aria-label={`Back to ${film.title}`}
            className={back}
          >
            <ArrowLeft className="size-5" />
          </Link>
        )}
        <p className="min-w-0 flex-1 leading-tight">
          <span className="font-display block truncate text-[17px] font-bold lg:text-xl">
            {film.title}
          </span>
          <span className="text-soft block truncate text-[13.5px]">
            {when}, {language}
          </span>
        </p>
        {sample && (
          <span className="bg-raised text-soft mr-2 rounded-md px-2 py-1 text-xs">
            Demo
          </span>
        )}
      </header>
      <main id="main" className="flex flex-1 flex-col">
        {children}
      </main>
    </div>
  );
}

function Stepper({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (by: number) => void;
}) {
  const button =
    "grid size-10 place-content-center rounded-full bg-raised hover:bg-[#2c2535] disabled:opacity-35";
  return (
    <div role="group" aria-label={label} className="flex items-center">
      <button
        type="button"
        disabled={value <= min}
        onClick={() => onChange(-1)}
        aria-label={`${label}: one less`}
        className={button}
      >
        <Minus className="size-4" />
      </button>
      <span className="w-[3.4rem] text-center leading-none">
        <span
          aria-live="polite"
          className="font-display block text-lg font-bold tabular-nums"
        >
          {value}
        </span>
        <span className="text-soft text-[11.5px]">{label}</span>
      </span>
      <button
        type="button"
        disabled={value >= max}
        onClick={() => onChange(1)}
        aria-label={`${label}: one more`}
        className={button}
      >
        <Plus className="size-4" />
      </button>
    </div>
  );
}

function NameForm({ onDone }: { onDone: (name: string) => void }) {
  const { sample } = useSite();
  const [errors, setErrors] = useState<{ name?: string; phone?: string }>({});
  const form = useRef<HTMLFormElement>(null);

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const [name, phone] = [
      String(data.get("name")).trim(),
      String(data.get("phone")).trim(),
    ];
    const found = {
      ...(name.length < 2 && { name: "Please tell us your name." }),
      ...(!isMobile(phone) && {
        phone: "Please enter a Sri Lankan mobile number, for example 071 234 5678.",
      }),
    };
    setErrors(found);
    const wrong = Object.keys(found)[0];
    if (wrong) form.current?.querySelector<HTMLInputElement>(`[name=${wrong}]`)?.focus();
    else onDone(name);
  }

  const fields = [
    {
      name: "name",
      label: "Name",
      type: "text",
      autoComplete: "name",
      inputMode: "text",
    },
    {
      name: "phone",
      label: "Mobile number",
      type: "tel",
      autoComplete: "tel",
      inputMode: "tel",
    },
  ] as const;
  return (
    <form ref={form} onSubmit={submit} noValidate className="max-w-md">
      <h1 className="text-4xl md:text-5xl">Who is coming?</h1>
      <div className="mt-6 grid gap-5">
        {fields.map(({ name, label, ...field }) => (
          <div key={name}>
            <label htmlFor={name} className="mb-1.5 block text-[15px] font-medium">
              {label}
            </label>
            <input
              id={name}
              name={name}
              {...field}
              required
              aria-invalid={Boolean(errors[name])}
              aria-describedby={errors[name] ? `${name}-error` : undefined}
              className="border-strong bg-panel aria-invalid:border-rose h-13 w-full rounded-xl border px-4 text-[17px] outline-offset-0"
            />
            {errors[name] && (
              <p id={`${name}-error`} className="mt-1.5 text-[14.5px] text-[#ff8ba5]">
                {errors[name]}
              </p>
            )}
          </div>
        ))}
      </div>
      <button type="submit" className="cta mt-7 w-full">
        {sample ? "Make my sample ticket" : "Book"}
      </button>
      {sample && (
        <p className="text-soft mt-4 text-[14.5px] leading-relaxed">
          This is a demo. Nothing is paid or reserved, and your details do not leave this
          phone.
        </p>
      )}
    </form>
  );
}
