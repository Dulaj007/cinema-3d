"use client";

import { useState } from "react";
import { saveServing } from "@/app/admin/(panel)/food/actions";
import { DEFAULTS, SERVING, servingText, type Site } from "@/lib/site";
import { Choice, Form, Submit, Switch, Text } from "./form";

/** Whether the cinema sells something to eat, and the words of the step where people add it. */
export function ServingForm({ food }: { food: Site["food"] }) {
  const [now, setNow] = useState(food);
  const change = (part: Partial<Site["food"]>) => setNow({ ...now, ...part });
  return (
    <Form action={saveServing} className="grid gap-5">
      <Switch
        name="on"
        label="This cinema sells snacks and drinks"
        hint="Switched off, they are gone from the whole site, from the booking and from this panel. The menu stays here for later."
        checked={now.on}
        onChange={(event) => change({ on: event.target.checked })}
      />
      <div hidden={!now.on} className="grid gap-5 lg:grid-cols-[1.2fr_1fr] lg:gap-8">
        <div className="grid content-start gap-5 sm:grid-cols-2">
          <Text
            name="name"
            label="What you call it"
            value={now.name}
            onChange={(event) => change({ name: event.target.value })}
            maxLength={30}
            placeholder={DEFAULTS.food.name}
          />
          <Choice
            name="way"
            label="How people get it"
            value={now.way}
            onChange={(event) => change({ way: event.target.value as typeof now.way })}
          >
            {Object.entries(SERVING).map(([way, { label }]) => (
              <option key={way} value={way}>
                {label}
              </option>
            ))}
          </Choice>
          <Text
            name="title"
            label="Question when they book"
            value={now.title}
            onChange={(event) => change({ title: event.target.value })}
            maxLength={60}
            placeholder={now.name}
            className="sm:col-span-2"
          />
          <Text
            name="text"
            label="Message below it"
            value={now.text}
            onChange={(event) => change({ text: event.target.value })}
            maxLength={200}
            placeholder={SERVING[now.way].text}
            hint="In your own words. Empty: the grey text, which follows your choice above."
            className="sm:col-span-2"
          />
        </div>
        <div className="bg-night self-start rounded-2xl p-5">
          <p className="text-faint text-[13px]">When people book</p>
          <p className="font-display mt-3 text-2xl font-bold">{now.title || now.name}</p>
          <p className="text-soft mt-1 text-[15px]">{servingText(now)}</p>
          <p className="text-faint mt-5 text-[13px]">On the ticket</p>
          <p className="mt-1.5 text-[15px]">{SERVING[now.way].ticket}</p>
        </div>
      </div>
      <Submit className="justify-self-start">Save</Submit>
    </Form>
  );
}
