"use client";

import {
  Copy,
  FlipHorizontal2,
  Heart,
  MoveHorizontal,
  Plus,
  Trash2,
  Wand2,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { saveHall } from "@/app/admin/(panel)/cinemas/actions";
import { HallTour } from "@/components/hall-tour";
import type { HallRow } from "@/db/schema";
import { layoutOf, type Plan } from "@/hall/layout";
import {
  LIMITS,
  blank,
  pairsOnly,
  readPlan,
  rowName,
  type BuiltPlan,
  type BuiltRow,
} from "@/hall/plan";
import type { Film } from "@/lib/film";
import { Form, Submit, Switch, Text } from "./form";
import { Card } from "./parts";

/** A hall: its plan, drawn by hand and shown in 3D, and the prices. */
export function HallForm({ hall, film }: { hall: HallRow; film?: Film }) {
  const [plan, setPlan] = useState<Plan>(hall.plan);
  const [shown, setShown] = useState<Plan>(hall.plan);
  // The walls go up again with every change, so this waits until the hand rests.
  useEffect(() => {
    if (plan === shown) return;
    const timer = setTimeout(() => {
      const good = plan.model === "measured" ? plan : readPlan(plan);
      if (good) setShown(good);
    }, 700);
    return () => clearTimeout(timer);
  }, [plan, shown]);
  const layout = layoutOf(shown);

  return (
    <Form action={saveHall} className="grid grid-cols-1 gap-4 md:gap-5">
      <input type="hidden" name="id" value={hall.id} />
      <input type="hidden" name="plan" value={JSON.stringify(plan)} />
      <div className="grid items-start gap-4 md:gap-5 lg:grid-cols-[1fr_1.4fr]">
        <Card title="The hall">
          <div className="grid gap-5 sm:grid-cols-2">
            <Text name="name" label="Name" defaultValue={hall.name} maxLength={40} />
            <Text
              name="sort"
              label="Place in the list"
              inputMode="numeric"
              defaultValue={hall.sort}
            />
            <Text
              name="cleaning"
              label="Minutes between films"
              inputMode="numeric"
              defaultValue={hall.cleaning}
              hint="To leave, to clean and to come in."
              className="sm:col-span-2"
            />
            <Switch
              name="active"
              label="Open"
              defaultChecked={hall.active}
              hint="Switched off, its times are not on the site."
              className="sm:col-span-2"
            />
          </div>
        </Card>
        <Card title="Prices in rupees" text="Every time can have prices of its own.">
          <div className="grid gap-5 sm:grid-cols-3">
            <Text
              name="adult"
              label="Adult"
              inputMode="numeric"
              defaultValue={hall.prices.adult}
            />
            <Text
              name="child"
              label="Child"
              inputMode="numeric"
              defaultValue={hall.prices.child}
            />
            <Text
              name="box"
              label="Couple box"
              inputMode="numeric"
              defaultValue={hall.prices.box}
              hint="For both seats."
            />
          </div>
        </Card>
      </div>
      {plan.model === "measured" ? (
        <Card
          title="Measured from photographs"
          text="This hall was built by hand from photographs of the real one, and every seat is where it is in the building. You can draw a plan of your own instead."
        >
          <button
            type="button"
            className="ghost"
            onClick={() => setPlan(blank({ rows: 9, seats: 20, aisles: 1, boxes: 2 }))}
          >
            Draw my own plan
          </button>
        </Card>
      ) : (
        <Builder plan={plan} onChange={setPlan} />
      )}
      <Submit className="justify-self-start">Save the hall</Submit>
      {film && (
        <Card
          title="In 3D"
          text={`${layout.seats.length} seats. Tap one and look around, exactly like your visitors.`}
        >
          <HallTour key={JSON.stringify(shown)} film={film} layout={layout} />
        </Card>
      )}
    </Form>
  );
}

const small =
  "border-strong bg-night h-11 w-full min-w-0 rounded-xl border px-3 text-[16px]";

function Size({
  label,
  value,
  limits: [min, max],
  step = 0.05,
  unit,
  onChange,
}: {
  label: string;
  value: number;
  limits: readonly [number, number];
  step?: number;
  unit?: string;
  onChange: (value: number) => void;
}) {
  return (
    <label className="grid gap-1.5 text-[15px] font-medium">
      <span>
        {label}
        {unit && <span className="text-faint font-normal"> {unit}</span>}
      </span>
      <input
        type="number"
        className={small}
        {...{ min, max, step, value }}
        onChange={(event) => {
          const next = Number(event.target.value);
          if (Number.isFinite(next)) onChange(next);
        }}
      />
    </label>
  );
}

function Builder({
  plan,
  onChange,
}: {
  plan: BuiltPlan;
  onChange: (plan: BuiltPlan) => void;
}) {
  const [start, setStart] = useState({
    rows: plan.rows.filter((row) => row.kind === "seat").length,
    seats: Math.max(...plan.rows.map((row) => row.cells.replaceAll(".", "").length)),
    aisles: 1 as 0 | 1 | 2,
    boxes: plan.rows.filter((row) => row.kind === "box").length,
  });
  const columns = Math.max(1, ...plan.rows.map((row) => row.cells.length));
  const wide = plan.rows.map((row) => ({
    ...row,
    cells: row.cells.padEnd(columns, "."),
  }));
  const set = (rows: BuiltRow[]) => onChange({ ...plan, rows });
  const change = (i: number, row: Partial<BuiltRow>) =>
    set(wide.map((old, k) => (k === i ? { ...old, ...row } : old)));
  const seats = plan.rows.reduce(
    (sum, row) => sum + row.cells.replaceAll(".", "").length,
    0,
  );
  const names = plan.rows.map((row) => row.name);
  const double = names.find((name, i) => names.indexOf(name) !== i || !name);
  const unused = () => {
    for (let n = 0; ; n++) if (!names.includes(rowName(n))) return rowName(n);
  };
  const columnsBy = (edit: (cells: string) => string) =>
    set(
      wide.map((row) => {
        const cells = edit(row.cells);
        return { ...row, cells: row.kind === "box" ? pairsOnly(cells) : cells };
      }),
    );

  return (
    <Card
      title="The plan"
      text="The screen is at the top. Tap a place to put a seat there or to take it away, or pull the mouse over several. Free columns become aisles."
    >
      <details className="bg-raised rounded-2xl p-4" open={seats === 0}>
        <summary className="flex cursor-pointer items-center gap-2.5 font-medium">
          <Wand2 className="text-glow size-5" aria-hidden /> Start with a simple hall
        </summary>
        <div className="mt-4 grid grid-cols-2 items-end gap-4 md:grid-cols-5">
          <Size
            label="Rows"
            step={1}
            limits={[1, LIMITS.rows]}
            value={start.rows}
            onChange={(rows) => setStart({ ...start, rows })}
          />
          <Size
            label="Seats in a row"
            step={1}
            limits={[2, LIMITS.cells - 4]}
            value={start.seats}
            onChange={(seats) => setStart({ ...start, seats })}
          />
          <label className="grid gap-1.5 text-[15px] font-medium">
            Aisles
            <select
              className={small}
              value={start.aisles}
              onChange={(event) =>
                setStart({ ...start, aisles: Number(event.target.value) as 0 | 1 | 2 })
              }
            >
              <option value={0}>At the walls only</option>
              <option value={1}>One in the middle</option>
              <option value={2}>Two</option>
            </select>
          </label>
          <Size
            label="Rows of couple boxes"
            step={1}
            limits={[0, 6]}
            value={start.boxes}
            onChange={(boxes) => setStart({ ...start, boxes })}
          />
          <button
            type="button"
            className="ghost min-h-11 px-4"
            onClick={() => {
              if (seats && !confirm("This draws the whole hall again. Go on?")) return;
              const fit = (n: number, most: number) =>
                Math.min(most, Math.max(0, Math.round(n)));
              onChange(
                blank({
                  rows: Math.max(1, fit(start.rows, LIMITS.rows - start.boxes)),
                  seats: Math.max(2, fit(start.seats, LIMITS.cells - 4)),
                  aisles: start.aisles,
                  boxes: fit(start.boxes, 6),
                }),
              );
            }}
          >
            Draw it
          </button>
        </div>
      </details>

      <div className="mt-5 flex flex-wrap items-center gap-2 text-[15px]">
        <p className="mr-auto font-medium" aria-live="polite">
          {seats} seats, {plan.rows.length} rows
          {seats > LIMITS.seats && (
            <span className="text-[#ff8ba5]"> (at most {LIMITS.seats})</span>
          )}
          {double !== undefined && (
            <span className="text-[#ff8ba5]">
              {" "}
              {double ? `(two rows are called ${double})` : "(a row has no name)"}
            </span>
          )}
        </p>
        <button
          type="button"
          className="ghost min-h-10 px-3.5 text-[14px]"
          disabled={plan.rows.length >= LIMITS.rows}
          onClick={() => set([{ ...wide[0], name: unused(), kind: "seat" }, ...wide])}
        >
          <Plus className="size-4" aria-hidden /> Row in front
        </button>
        <button
          type="button"
          className="ghost min-h-10 px-3.5 text-[14px]"
          disabled={columns >= LIMITS.cells}
          onClick={() => columnsBy((cells) => `.${cells}.`.slice(0, LIMITS.cells))}
        >
          <MoveHorizontal className="size-4" aria-hidden /> Wider
        </button>
        <button
          type="button"
          className="ghost min-h-10 px-3.5 text-[14px]"
          onClick={() => columnsBy((cells) => [...cells].reverse().join(""))}
        >
          <FlipHorizontal2 className="size-4" aria-hidden /> Mirror
        </button>
      </div>

      <Grid rows={wide} first={plan.first} onChange={change} onRows={set} />

      <div className="mt-3 flex flex-wrap gap-2">
        {(["seat", "box"] as const).map((kind) => (
          <button
            key={kind}
            type="button"
            className="ghost min-h-10 px-3.5 text-[14px]"
            disabled={plan.rows.length >= LIMITS.rows}
            onClick={() => {
              const last = wide[wide.length - 1];
              set([
                ...wide,
                {
                  name: unused(),
                  kind,
                  cells: kind === "box" ? pairsOnly(last.cells) : last.cells,
                },
              ]);
            }}
          >
            <Plus className="size-4" aria-hidden />
            {kind === "box" ? "Row of couple boxes at the back" : "Row at the back"}
          </button>
        ))}
        {(
          [
            ["A in front", (i: number) => rowName(i)],
            ["A at the back", (i: number) => rowName(wide.length - 1 - i)],
          ] as const
        ).map(([label, name]) => (
          <button
            key={label}
            type="button"
            className="ghost min-h-10 px-3.5 text-[14px]"
            onClick={() => set(wide.map((row, i) => ({ ...row, name: name(i) })))}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="border-line mt-6 grid grid-cols-2 items-end gap-4 border-t pt-5 md:grid-cols-4">
        <Size
          label="Width of the screen"
          unit="m"
          step={0.1}
          limits={LIMITS.screen}
          value={plan.screen}
          onChange={(screen) => onChange({ ...plan, screen })}
        />
        <label className="grid gap-1.5 text-[15px] font-medium">
          Shape of the screen
          <select
            className={small}
            value={plan.shape}
            onChange={(event) => onChange({ ...plan, shape: Number(event.target.value) })}
          >
            <option value={2.39}>Very wide, 2.39 : 1</option>
            <option value={1.85}>Wide, 1.85 : 1</option>
            <option value={1.43}>Tall, 1.43 : 1</option>
            {![2.39, 1.85, 1.43].includes(plan.shape) && (
              <option value={plan.shape}>{plan.shape} : 1</option>
            )}
          </select>
        </label>
        <Size
          label="Screen to first row"
          unit="m"
          step={0.1}
          limits={LIMITS.front}
          value={plan.front}
          onChange={(front) => onChange({ ...plan, front })}
        />
        <Size
          label="Row to row"
          unit="m"
          limits={LIMITS.pitch}
          value={plan.pitch}
          onChange={(pitch) => onChange({ ...plan, pitch })}
        />
        <Size
          label="Step up per row"
          unit="m"
          step={0.01}
          limits={LIMITS.rise}
          value={plan.rise}
          onChange={(rise) => onChange({ ...plan, rise })}
        />
        <label className="grid gap-1.5 text-[15px] font-medium">
          Seat number 1 is
          <select
            className={small}
            value={plan.first}
            onChange={(event) =>
              onChange({ ...plan, first: event.target.value as "left" | "right" })
            }
          >
            <option value="left">on the left</option>
            <option value="right">on the right</option>
          </select>
        </label>
        <label className="col-span-2 flex min-h-11 cursor-pointer items-center gap-3 text-[15px] font-medium">
          <input
            type="checkbox"
            className="switch"
            checked={plan.shifted}
            onChange={(event) => onChange({ ...plan, shifted: event.target.checked })}
          />
          Every second row half a seat to the side
        </label>
      </div>
    </Card>
  );
}

function Grid({
  rows,
  first,
  onChange,
  onRows,
}: {
  rows: BuiltRow[];
  first: "left" | "right";
  onChange: (i: number, row: Partial<BuiltRow>) => void;
  onRows: (rows: BuiltRow[]) => void;
}) {
  /** What the mouse draws while its button is down. */
  const pen = useRef<"x" | "." | null>(null);
  useEffect(() => {
    const stop = () => (pen.current = null);
    addEventListener("pointerup", stop);
    return () => removeEventListener("pointerup", stop);
  }, []);
  const numbers = useMemo(
    () =>
      rows.map(({ cells }) => {
        const all = cells.replaceAll(".", "").length;
        let n = 0;
        return [...cells].map((cell) =>
          cell === "x" ? (first === "left" ? ++n : all - n++) : 0,
        );
      }),
    [rows, first],
  );

  const paint = (i: number, n: number, sign: "x" | ".") => {
    const { kind, cells } = rows[i];
    if (cells[n] === sign) return;
    const put = (from: number, count: number) =>
      onChange(i, {
        cells: cells.slice(0, from) + sign.repeat(count) + cells.slice(from + count),
      });
    if (kind === "seat") return put(n, 1);
    // Couple boxes come and go as pairs.
    if (sign === "x") {
      if (cells[n + 1] === ".") put(n, 2);
      else if (cells[n - 1] === ".") put(n - 1, 2);
      return;
    }
    let start = n;
    while (cells[start - 1] === "x") start--;
    put(n - ((n - start) % 2), 2);
  };

  return (
    <div className="bg-night border-line mt-3 overflow-x-auto rounded-2xl border p-3 md:p-4">
      <div className="mx-auto w-max">
        <div className="mb-4 flex gap-1.5">
          <span className="w-11 shrink-0" />
          <span className="text-faint flex-1 border-t-4 border-[var(--accent)] pt-1.5 text-center text-[13px]">
            Screen
          </span>
          <span className="w-[6.75rem] shrink-0" />
        </div>
        {rows.map((row, i) => (
          <div key={i} className="mb-1 flex items-center gap-1.5">
            <input
              aria-label={`Name of row ${i + 1}`}
              value={row.name}
              maxLength={2}
              onChange={(event) =>
                onChange(i, {
                  name: event.target.value.toUpperCase().replace(/[^A-Z]/g, ""),
                })
              }
              className="text-soft focus:bg-raised h-8 w-11 shrink-0 rounded-md bg-transparent text-center text-[14px] font-semibold"
            />
            <div
              className="flex flex-1 justify-center"
              role="group"
              aria-label={`Row ${row.name}`}
            >
              {[...row.cells].map((cell, n) => (
                <button
                  key={n}
                  type="button"
                  aria-pressed={cell === "x"}
                  aria-label={
                    cell === "x"
                      ? `Seat ${row.name}${numbers[i][n]}`
                      : `Row ${row.name}, place ${n + 1}, empty`
                  }
                  onPointerDown={(event) => {
                    if (event.pointerType !== "mouse" || event.button) return;
                    event.currentTarget.releasePointerCapture?.(event.pointerId);
                    pen.current = cell === "x" ? "." : "x";
                    paint(i, n, pen.current);
                  }}
                  onPointerEnter={() => pen.current && paint(i, n, pen.current)}
                  onClick={(event) => {
                    // The mouse has done its work already. This is for fingers and keys.
                    if ((event.nativeEvent as PointerEvent).pointerType !== "mouse")
                      paint(i, n, cell === "x" ? "." : "x");
                  }}
                  className={`group grid h-8 w-7 place-content-center text-[10px] leading-none font-semibold tabular-nums select-none`}
                >
                  <span
                    className={`grid h-6.5 w-6 place-content-center rounded-md border-b-[3px] ${
                      cell !== "x"
                        ? "group-hover:bg-raised border-transparent"
                        : row.kind === "box"
                          ? "border-[#ff9d86] bg-[#a8456b]"
                          : "border-[#c93c55] bg-[#8c2a5c]"
                    }`}
                  >
                    {cell === "x" ? (
                      numbers[i][n]
                    ) : (
                      <span className="bg-strong size-1 rounded-full" />
                    )}
                  </span>
                </button>
              ))}
            </div>
            <div className="text-faint flex w-[6.75rem] shrink-0">
              <button
                type="button"
                aria-pressed={row.kind === "box"}
                aria-label={`Row ${row.name}: couple boxes`}
                title="Couple boxes"
                onClick={() =>
                  onChange(
                    i,
                    row.kind === "box"
                      ? { kind: "seat" }
                      : { kind: "box", cells: pairsOnly(row.cells) },
                  )
                }
                className="hover:text-text aria-pressed:text-rose grid size-9 place-content-center"
              >
                <Heart
                  className="size-4"
                  fill={row.kind === "box" ? "currentColor" : "none"}
                />
              </button>
              <button
                type="button"
                aria-label={`Copy row ${row.name}`}
                title="Copy"
                disabled={rows.length >= LIMITS.rows}
                onClick={() => {
                  let n = 0;
                  while (rows.some(({ name }) => name === rowName(n))) n++;
                  onRows([
                    ...rows.slice(0, i + 1),
                    { ...row, name: rowName(n) },
                    ...rows.slice(i + 1),
                  ]);
                }}
                className="hover:text-text grid size-9 place-content-center"
              >
                <Copy className="size-4" />
              </button>
              <button
                type="button"
                aria-label={`Remove row ${row.name}`}
                title="Remove"
                disabled={rows.length < 2}
                onClick={() => onRows(rows.filter((_, k) => k !== i))}
                className="hover:text-text grid size-9 place-content-center disabled:opacity-30"
              >
                <Trash2 className="size-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
