"use client";

import { ArrowLeft, Minus, Plus, Sparkles } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { tryCode, type BookAnswer, type BookWish } from "@/app/book/[id]/actions";
import { HallView } from "@/components/hall-view";
import { Legend, SeatMap, shapeOf } from "@/components/seat-map";
import { useSite } from "@/components/site";
import { useNow } from "@/components/time";
import type { Prices } from "@/db/schema";
import { count as counted } from "@/lib/count";
import { picture, type Film } from "@/lib/film";
import { layoutOf, viewFrom, type Plan, type Seat } from "@/hall/layout";
import {
  foodLines,
  foodNames,
  priced,
  type Basket,
  type Food,
  type Offer,
} from "@/lib/extras";
import {
  MAX_PARTY,
  bill,
  change,
  complete,
  fit,
  lineName,
  people,
  seatNames,
  tap,
  together,
  type Line,
  type Party,
} from "@/lib/seats";
import { isOver, type Show } from "@/lib/shows";
import { rupees, tel } from "@/lib/site";
import { newCode } from "@/lib/orders";
import { keepTicket, useTickets } from "@/lib/tickets";
import type { Step } from "@/lib/steps";
import { clock, dayAt, dayName } from "@/lib/time";
import type { Way } from "@/server/orders";
import { Details, type Person } from "./details";
import { CodeField, Snacks } from "./extras";

/** Seats, then a name, then the ticket. Works with one thumb. */
export function Booking({
  show,
  film,
  hall,
  prices,
  sold,
  ways,
  menu,
  offers,
  book,
  letGo,
  known,
  till,
  now: server,
}: {
  show: Show;
  film: Film;
  hall: { name: string; plan: Plan };
  prices: Prices;
  /** Seats that somebody else has. */
  sold: string[];
  /** Ways to pay. Empty: this show is not sold on the site. */
  ways: Way[];
  /** What the counter of this cinema sells. */
  menu: Food[];
  /** Offers that count by themselves on this day. */
  offers: Offer[];
  book: (wish: BookWish) => Promise<BookAnswer>;
  /** Gives back the seats of an order that was not paid. */
  letGo?: (
    key: string,
  ) => Promise<
    { seats: string[]; party: Party; lines: Line[]; coupon?: Offer } | undefined
  >;
  /** What a visitor who is signed in does not have to type. */
  known?: Partial<Person>;
  /** An admin sells at the counter. */
  till?: boolean;
  now: number;
}) {
  const router = useRouter();
  const now = useNow(server);
  const tickets = useTickets();
  const { cinemas } = useSite();
  const cinema = cinemas.find(({ id }) => id === show.cinema) ?? cinemas[0];
  const layout = layoutOf(hall.plan);
  /** Seats that were given back just now. The next answer of the server knows that itself. */
  const [freed, setFreed] = useState<{ seats: string[]; of: string[] }>();
  const taken = useMemo(() => {
    const set = new Set(sold);
    if (freed?.of === sold) freed.seats.forEach((id) => set.delete(id));
    for (const ticket of tickets ?? [])
      if (ticket.show === show.id) ticket.seats.forEach((id) => set.add(id));
    return set;
  }, [show, sold, tickets, freed]);

  const [party, setParty] = useState<Party>({ adults: 2, children: 0 });
  // Two good seats are chosen already, so the fastest booking is a single tap.
  const [picked, setPicked] = useState<Seat[]>(() =>
    together({ adults: 2, children: 0 }, new Set(sold), layout),
  );
  const [seen, setSeen] = useState("");
  const [basket, setBasket] = useState<Basket>({});
  /** The offer behind a code that somebody has typed. */
  const [coupon, setCoupon] = useState<Offer>();
  const [step, setStep] = useState<"seats" | "name">("seats");
  const [done, setDone] = useState(false);
  const [lost, setLost] = useState<string[]>([]);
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
  // Back from a payment that was not finished: those seats are free again.
  useEffect(() => {
    const key = heldFor(show.id);
    if (!key || !letGo) return;
    keepHeld();
    letGo(key).then((gone) => {
      if (!gone) return;
      setFreed({ seats: gone.seats, of: sold });
      setParty(gone.party);
      setPicked(gone.seats.flatMap((id) => layout.byId.get(id) ?? []));
      setCoupon(gone.coupon);
      setBasket(
        Object.fromEntries(
          menu.flatMap(({ id, name }) => {
            const line = gone.lines.find(
              ({ kind, label }) => kind === "food" && label === name,
            );
            return line ? [[id, line.count]] : [];
          }),
        ),
      );
      router.refresh();
    });
  }, [show.id, letGo, router, sold, layout, menu]);
  // How far people get. The till is not a visitor.
  const note = (step: Step) => !till && counted(step, film.slug);
  useEffect(() => {
    if (!till) counted("time", film.slug);
  }, [till, film.slug]);
  const next = () => {
    note("seats");
    history.pushState(null, "", "?step=name");
    setStep("name");
    scrollTo(0, 0);
  };

  const count = people(party);
  const ready = complete(chosen, party);
  const visit = { cinema: show.cinema, day: show.day, people: count };
  const { lines, total, offer } = priced(
    bill(chosen, party, prices).lines,
    foodLines(basket, menu),
    coupon ? [...offers, coupon] : offers,
    visit,
  );
  const saved = -(lines.find(({ kind }) => kind === "offer")?.amount ?? 0);
  /** The seat to look from: the one that was touched last. */
  const first =
    chosen.find(({ id }) => id === seen) ??
    chosen[Math.floor((chosen.length - 1) / 2)] ??
    layout.seats[layout.seats.length >> 1];
  const view = viewFrom(first, layout.screen);
  const yours = useMemo(() => new Set(chosen.map((seat) => seat.id)), [chosen]);
  const missing = count - chosen.length;
  const when = `${dayName(show.day, dayAt(now))}, ${clock(show.time)}`;

  const resize = (who: keyof Party, by: number) => {
    const wanted = change(party, who, by);
    if (wanted === party) return;
    setParty(wanted);
    if (people(wanted) !== count) setPicked(fit(chosen, wanted, taken, layout));
  };

  /** Without a database the ticket is made on the phone, and says that it is a sample. */
  function onPhone(name: string) {
    const code = newCode();
    setDone(true);
    note("done");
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
      sample: true,
      day: show.day,
      time: show.time,
      ends: show.ends,
      language: show.language,
      seats: chosen.map((seat) => seat.id),
      party,
      total,
      food: foodNames(lines) || undefined,
      name,
    });
    router.push(`/tickets?new=${code}`);
  }

  async function finish(person: Person): Promise<BookAnswer | void> {
    note("pay");
    if (person.way === "phone") return onPhone(person.name);
    const answer = await book({
      ...person,
      show: show.id,
      seats: chosen.map((seat) => seat.id),
      party,
      food: Object.fromEntries(
        menu.flatMap(({ id }) => (basket[id] ? [[id, basket[id]]] : [])),
      ),
      code: coupon?.code,
      total,
      before: heldFor(show.id),
    });
    if ("error" in answer) {
      if (answer.field) {
        // Something has changed since this page was opened. The next answer knows the new prices.
        if (answer.field === "code") setCoupon(undefined);
        router.refresh();
      }
      if (answer.gone) {
        // The map shows what is left, and the seats that are free stay chosen.
        const gone = new Set(answer.gone);
        setPicked(picked.filter((seat) => !gone.has(seat.id)));
        history.back();
        setLost(answer.gone);
        router.refresh();
      }
      return answer;
    }
    setDone(true);
    if (answer.held) keepHeld(show.id, answer.held);
    if (answer.pay) {
      send(answer.pay);
      // The button stays busy until the payment page is there.
      return new Promise(() => {});
    }
    // Whoever pays later is counted when they come back, see OrderView.
    if (!answer.held) note("done");
    router.push(answer.go);
  }

  if (isOver(show, now) && !done && !till)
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

  if (!ways.length)
    return (
      <Shell film={film} when={when} language={show.language}>
        <div className="wrap grid flex-1 place-content-center justify-items-center gap-4 py-24 text-center">
          <h1 className="text-4xl">Tickets are at the counter.</h1>
          <p className="text-soft max-w-sm">
            {cinema?.name} does not sell tickets for this show on the site.
          </p>
          {cinema?.phone && (
            <a href={tel(cinema.phone)} className="cta mt-2">
              Call {cinema.phone}
            </a>
          )}
        </div>
      </Shell>
    );

  const summary = (
    <dl className="grid gap-2 text-[15px]">
      {lines.map((line, i) => (
        <div
          key={i}
          className={`flex justify-between gap-4 ${line.kind === "offer" ? "text-glow" : "text-soft"}`}
        >
          <dt className="min-w-0">{lineName(line)}</dt>
          <dd className="whitespace-nowrap tabular-nums">{rupees(line.amount)}</dd>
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
      till={till}
    >
      {step === "seats" ? (
        <div className="mx-auto grid w-full max-w-[96rem] flex-1 content-start lg:grid-cols-[1.35fr_1fr] lg:gap-8 lg:p-8 lg:pt-2">
          <h1 className="sr-only">Choose your seats for {film.title}</h1>
          <div className="sticky top-14 z-20 has-data-big:z-[60] lg:static">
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
                onClick={() => {
                  setSeen("");
                  setPicked(together(party, taken, layout));
                }}
                aria-label="Best seats"
                className="bg-raised flex min-h-11 items-center gap-1.5 rounded-full px-3.5 text-[14px] font-medium hover:bg-[#2c2535]"
              >
                <Sparkles className="text-glow size-4" aria-hidden /> Best
              </button>
            </div>
            <p className="text-soft mt-3 text-center text-[14.5px] lg:mt-5">
              {count > 1 ? "Tap any seats, together or apart." : "Tap any seat."}
            </p>
            <div
              className="mt-3 w-full self-center lg:mt-6 lg:max-w-[calc((100svh-24rem)*var(--shape))]"
              style={{ "--shape": shapeOf(layout) } as React.CSSProperties}
            >
              <SeatMap
                layout={layout}
                taken={taken}
                chosen={chosen}
                onTap={(seat) => {
                  setSeen(seat.id);
                  setPicked(tap(seat, chosen, party, taken, layout));
                }}
              />
            </div>
            {lost.length > 0 && (
              <p role="alert" className="text-glow mt-3 text-center text-[15px]">
                Somebody was faster with {seatNames(lost.map((id) => ({ id })))}. Please
                look again.
              </p>
            )}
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
                {ready && offer && (
                  <span className="text-glow ml-2 text-[14px] whitespace-nowrap">
                    <s className="text-faint mr-1.5 tabular-nums">
                      {rupees(total + saved)}
                    </s>
                    <span className="sr-only sm:not-sr-only">{offer.title}</span>
                  </span>
                )}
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
          <Details ways={ways} total={total} known={known} till={till} onDone={finish}>
            <Snacks menu={menu} basket={basket} onChange={setBasket} />
            <CodeField
              coupon={coupon}
              counts={offer}
              visit={visit}
              onDrop={() => setCoupon(undefined)}
              onTry={async (code) => {
                const answer = await tryCode(code, show.id, count);
                if ("error" in answer) return answer.error;
                setCoupon(answer.offer);
                return "";
              }}
            />
          </Details>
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
  till,
  children,
}: {
  film: Film;
  when: string;
  language: string;
  onBack?: () => void;
  till?: boolean;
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
            href={till ? "/admin/sell" : `/movies/${film.slug}`}
            aria-label={till ? "Back to the shows" : `Back to ${film.title}`}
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

const HELD = "cinema3d:held";

/** The order of this tab that waits for its payment. */
function heldFor(show: string): string | undefined {
  try {
    const [of, key] = (sessionStorage.getItem(HELD) ?? "").split(" ");
    return of === show ? key : undefined;
  } catch {
    return undefined;
  }
}
function keepHeld(show?: string, key?: string) {
  try {
    if (show && key) sessionStorage.setItem(HELD, `${show} ${key}`);
    else sessionStorage.removeItem(HELD);
  } catch {}
}

/** Goes to the payment page with everything that it has to know. */
export function send({
  action,
  fields,
}: {
  action: string;
  fields: Record<string, string>;
}) {
  const form = document.createElement("form");
  form.method = "post";
  form.action = action;
  form.hidden = true;
  for (const [name, value] of Object.entries(fields)) {
    const input = document.createElement("input");
    Object.assign(input, { type: "hidden", name, value });
    form.append(input);
  }
  document.body.append(form);
  form.submit();
}
