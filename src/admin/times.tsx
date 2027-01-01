"use client";

import { useState } from "react";
import { addTimes, copyDay } from "@/app/admin/(panel)/times/actions";
import { Choice, Form, Submit, Text } from "./form";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** Which days of the week count, when there is more than one day. */
export function Weekdays() {
  const [chosen, setChosen] = useState(WEEKDAYS.map((_, i) => (i + 1) % 7));
  return (
    <fieldset>
      <legend className="mb-1.5 text-[15px] font-medium">On these weekdays</legend>
      <input type="hidden" name="weekdays" value={chosen.join(",")} />
      <div className="flex flex-wrap gap-1.5">
        {WEEKDAYS.map((name, i) => {
          const day = (i + 1) % 7;
          const on = chosen.includes(day);
          return (
            <button
              key={name}
              type="button"
              aria-pressed={on}
              onClick={() =>
                setChosen(on ? chosen.filter((d) => d !== day) : [...chosen, day])
              }
              className="bg-raised text-soft aria-pressed:bg-text aria-pressed:text-night min-h-11 rounded-xl px-3.5 text-[15px] font-medium"
            >
              {name}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

export interface FilmChoice {
  slug: string;
  title: string;
  runtime: number | null;
  languages: string[];
}

export const Formats = () => (
  <datalist id="formats">
    {["2D", "3D", "IMAX", "4DX", "ScreenX", "Atmos"].map((name) => (
      <option key={name} value={name} />
    ))}
  </datalist>
);

/** Other prices than the ones of the hall. */
export function OwnPrices({
  prices,
}: {
  prices?: { adult: number; child: number; box: number } | null;
}) {
  return (
    <details open={Boolean(prices)}>
      <summary className="text-soft min-h-9 cursor-pointer text-[15px]">
        Other prices than the hall
      </summary>
      <div className="mt-3 grid grid-cols-3 gap-3">
        <Text
          name="adult"
          label="Adult"
          inputMode="numeric"
          defaultValue={prices?.adult}
        />
        <Text
          name="child"
          label="Child"
          inputMode="numeric"
          defaultValue={prices?.child}
        />
        <Text name="box" label="Box" inputMode="numeric" defaultValue={prices?.box} />
      </div>
    </details>
  );
}

export function AddTimes({
  films,
  halls,
  day,
}: {
  films: FilmChoice[];
  halls: { id: string; name: string }[];
  day: string;
}) {
  const [slug, setSlug] = useState(films[0]?.slug ?? "");
  const [from, setFrom] = useState(day);
  const [to, setTo] = useState("");
  const film = films.find((one) => one.slug === slug);
  return (
    <Form action={addTimes}>
      <Choice
        name="film"
        label="Film"
        value={slug}
        onChange={(event) => setSlug(event.target.value)}
      >
        {films.map(({ slug, title }) => (
          <option key={slug} value={slug}>
            {title}
          </option>
        ))}
      </Choice>
      <Choice name="hall" label="Hall">
        {halls.map(({ id, name }) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </Choice>
      <Text
        name="times"
        label="Times"
        placeholder="10:30, 2 pm, 7:30 pm"
        hint="One or several, divided by commas."
      />
      <div className="grid grid-cols-2 gap-3">
        <Text
          name="from"
          label="First day"
          type="date"
          value={from}
          onChange={(event) => setFrom(event.target.value)}
        />
        <Text
          name="to"
          label="Last day"
          type="date"
          value={to}
          min={from}
          onChange={(event) => setTo(event.target.value)}
          hint="Empty: one day only."
        />
      </div>
      {to > from && <Weekdays />}
      <div className="grid grid-cols-2 gap-3">
        <Text
          key={`language-${slug}`}
          name="language"
          label="Language"
          list="languages"
          defaultValue={film?.languages[0]}
        />
        <Text name="format" label="Format" list="formats" defaultValue="2D" />
        <datalist id="languages">
          {[
            ...new Set([
              ...(film?.languages ?? []),
              "Sinhala",
              "Tamil",
              "English",
              "Hindi",
            ]),
          ].map((name) => (
            <option key={name} value={name} />
          ))}
        </datalist>
        <Formats />
      </div>
      <Text
        key={`minutes-${slug}`}
        name="minutes"
        label="Minutes in the hall"
        inputMode="numeric"
        defaultValue={film?.runtime ? film.runtime + 10 : ""}
        hint="The film and 10 minutes of trailers. Cleaning is added by itself."
      />
      <OwnPrices />
      <Submit>Add</Submit>
    </Form>
  );
}

export function CopyDay({
  cinema,
  day,
  next,
}: {
  cinema: string;
  day: string;
  next: string;
}) {
  return (
    <Form action={copyDay}>
      <input type="hidden" name="cinema" value={cinema} />
      <input type="hidden" name="day" value={day} />
      <div className="grid grid-cols-2 gap-3">
        <Text name="from" label="From" type="date" defaultValue={next} min={next} />
        <Text name="to" label="To" type="date" defaultValue={next} min={next} />
      </div>
      <Weekdays />
      <Submit quiet>Copy this day</Submit>
    </Form>
  );
}
