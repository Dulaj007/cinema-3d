"use client";

import { useState } from "react";
import { saveOffer } from "@/app/admin/(panel)/offers/actions";
import type { OfferRow } from "@/db/schema";
import { Area, Choice, Form, Submit, Text } from "./form";
import { Card, Cinemas } from "./parts";
import { PictureField } from "./picture";

const DAYS = [
  [1, "Mon"],
  [2, "Tue"],
  [3, "Wed"],
  [4, "Thu"],
  [5, "Fri"],
  [6, "Sat"],
  [0, "Sun"],
] as const;

export function OfferForm({
  offer,
  cinemas,
}: {
  offer?: OfferRow;
  cinemas: { id: string; name: string }[];
}) {
  const [cut, setCut] = useState<OfferRow["cut"]>(offer?.cut ?? "percent");
  return (
    <Form action={saveOffer} className="grid items-start gap-4 md:gap-5 lg:grid-cols-2">
      <input type="hidden" name="id" value={offer?.id ?? ""} />
      <div className="grid gap-4 md:gap-5">
        <Card title="What people see">
          <div className="grid gap-5">
            <Text
              name="title"
              label="Title"
              placeholder="Cheap Tuesday"
              defaultValue={offer?.title}
              maxLength={50}
              hint="It stands on the bill as well."
            />
            <Area
              name="text"
              label="Text"
              placeholder="Every film, every seat, a fifth off."
              defaultValue={offer?.text}
              maxLength={300}
              rows={2}
              hint="The days, the people and the code stand below it by themselves."
            />
            <PictureField
              name="picture"
              label="Picture"
              value={offer?.picture}
              ratio="16 / 9"
            />
          </div>
        </Card>
        <Card title="Where">
          <div className="grid gap-5 sm:grid-cols-2">
            <Choice
              name="state"
              label="Who knows it"
              defaultValue={offer?.state ?? "open"}
              className="sm:col-span-2"
            >
              <option value="open">Everybody, it is on the site</option>
              <option value="secret">Only people who have the code</option>
              <option value="off">Nobody, it is switched off</option>
            </Choice>
            <Cinemas all={cinemas} of={offer?.cinemas} className="sm:col-span-2" />
            <Text
              name="sort"
              label="Place in the list"
              inputMode="numeric"
              defaultValue={offer?.sort ?? 0}
              hint="The smallest number comes first."
            />
          </div>
        </Card>
      </div>
      <div className="grid gap-4 md:gap-5">
        <Card title="What it does">
          <div className="grid gap-5 sm:grid-cols-2">
            <Choice
              name="cut"
              label="It is"
              value={cut}
              onChange={(event) => setCut(event.target.value as OfferRow["cut"])}
              className="sm:col-span-2"
            >
              <option value="percent">Per cent off</option>
              <option value="amount">Rupees off</option>
              <option value="none">Only words and a picture</option>
            </Choice>
            {cut !== "none" && (
              <>
                <Text
                  name="value"
                  label={cut === "percent" ? "Per cent" : "Rupees"}
                  inputMode="numeric"
                  defaultValue={offer?.value || ""}
                />
                <Choice
                  name="target"
                  label="Off"
                  defaultValue={offer?.target ?? "tickets"}
                >
                  <option value="tickets">Tickets</option>
                  <option value="food">Snacks and drinks</option>
                  <option value="all">Everything</option>
                </Choice>
                <Text
                  name="code"
                  label="Code"
                  placeholder="HELLO10"
                  defaultValue={offer?.code}
                  maxLength={20}
                  autoCapitalize="characters"
                  hint="Letters and numbers. Empty: it counts by itself, for everybody who fits."
                  className="sm:col-span-2"
                />
              </>
            )}
          </div>
        </Card>
        <Card title="When and for whom" text="Everything here can stay empty.">
          <div className="grid gap-5 sm:grid-cols-2">
            <Text
              name="first"
              label="First day of the film"
              type="date"
              defaultValue={offer?.first}
            />
            <Text name="last" label="Last day" type="date" defaultValue={offer?.last} />
            <fieldset className="sm:col-span-2">
              <legend className="mb-2 text-[15px] font-medium">Only on</legend>
              <div className="flex flex-wrap gap-2">
                {DAYS.map(([day, name]) => (
                  <label
                    key={day}
                    className="border-strong has-checked:bg-text has-checked:text-night flex min-h-11 cursor-pointer items-center rounded-full border px-4 text-[15px] font-medium has-focus-visible:outline-2"
                  >
                    <input
                      type="checkbox"
                      name={`day-${day}`}
                      defaultChecked={offer?.weekdays.includes(day)}
                      className="sr-only"
                    />
                    {name}
                  </label>
                ))}
              </div>
            </fieldset>
            <Text
              name="least"
              label="People at least"
              inputMode="numeric"
              defaultValue={offer?.least ?? 1}
            />
            <Text
              name="most"
              label="Orders at most"
              inputMode="numeric"
              defaultValue={offer?.most || ""}
              hint="In all. Empty: no limit."
            />
          </div>
        </Card>
        <Submit className="w-full">{offer ? "Save" : "Add the offer"}</Submit>
      </div>
    </Form>
  );
}
