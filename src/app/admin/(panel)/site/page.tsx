import type { Metadata } from "next";
import { Area, Do, Form, Submit, Switch, Text } from "@/admin/form";
import { Card, Chips, Head } from "@/admin/parts";
import { PictureField } from "@/admin/picture";
import { requireAdmin } from "@/server/sessions";
import { getSite } from "@/server/site";
import {
  removeSamples,
  saveContact,
  saveHome,
  saveName,
  savePages,
  saveSales,
  saveSearch,
  saveState,
} from "./actions";

export const metadata: Metadata = { title: "Name and texts" };

const parts = {
  name: "Name and signs",
  search: "Search and sharing",
  contact: "Contact",
  home: "Front page",
  pages: "Questions and rules",
  sales: "Selling tickets",
  samples: "Samples",
};

const Save = () => <Submit className="justify-self-start">Save</Submit>;

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ part?: string }>;
}) {
  await requireAdmin();
  const [site, { part: asked }] = await Promise.all([getSite(), searchParams]);
  const part = asked && asked in parts ? (asked as keyof typeof parts) : "name";
  const { name, search, contact, home, pages, sales, state } = site;
  return (
    <>
      <Head title="Name and texts">Everything the site says about itself.</Head>
      <Chips
        label="Parts"
        now={part}
        items={Object.entries(parts).map(([key, label]) => ({
          key,
          label,
          href: `/admin/site?part=${key}`,
        }))}
      />

      {part === "name" && (
        <Card>
          <Form action={saveName}>
            <Text
              name="name"
              label="Name"
              defaultValue={name.name}
              maxLength={40}
              hint="In the header, on tickets and in the tab of the browser."
            />
            <Text
              name="line"
              label="Line below the name"
              defaultValue={name.line}
              maxLength={120}
              hint="At the bottom of every page."
            />
            <div className="grid gap-5 md:grid-cols-[2fr_1fr]">
              <PictureField
                name="logo"
                label="Logo"
                value={name.logo}
                ratio="4 / 1"
                most={1280}
                contain
                hint="Wide, light colours, without a background. Empty: the sign of this site with the name."
              />
              <PictureField
                name="icon"
                label="Icon"
                value={name.icon}
                ratio="1 / 1"
                most={1024}
                contain
                className="max-w-44"
                hint="Square. For the browser and the home screen of a phone."
              />
            </div>
            <Save />
          </Form>
        </Card>
      )}

      {part === "search" && (
        <Card>
          <Form action={saveSearch}>
            <Text
              name="title"
              label="Title"
              defaultValue={search.title}
              maxLength={90}
              hint="The blue line on Google. About 60 letters fit."
            />
            <Area
              name="description"
              label="Description"
              defaultValue={search.description}
              maxLength={300}
              rows={3}
              hint="The grey text below it. About 155 letters fit."
            />
            <PictureField
              name="picture"
              label="Picture for shared links"
              value={search.picture}
              ratio="1200 / 630"
              className="max-w-lg"
              hint="What WhatsApp and Facebook show. Empty: a picture of the hall."
            />
            <Save />
          </Form>
        </Card>
      )}

      {part === "contact" && (
        <Card text="For the whole site. Every cinema has its own address and number too.">
          <Form action={saveContact}>
            <div className="grid gap-5 md:grid-cols-2">
              <Text
                name="phone"
                label="Phone"
                type="tel"
                defaultValue={contact.phone}
                placeholder="011 234 5678"
              />
              <Text
                name="email"
                label="Email"
                type="email"
                defaultValue={contact.email}
              />
            </div>
            <Text
              name="hours"
              label="When somebody answers"
              defaultValue={contact.hours}
              placeholder="Every day, 9.00 to 21.00"
            />
            <Area
              name="social"
              label="Social networks"
              defaultValue={contact.social}
              rows={4}
              placeholder="Facebook https://www.facebook.com/…"
              hint="One on each line: the name, then the address."
            />
            <Save />
          </Form>
        </Card>
      )}

      {part === "home" && (
        <Card>
          <Form action={saveHome}>
            <Text
              name="notice"
              label="Message on top"
              defaultValue={home.notice}
              maxLength={200}
              placeholder="Closed on Vesak Poya Day."
              hint="Stands above everything. Empty: nothing stands there."
            />
            {(
              [
                ["now", "Films that are on"],
                ["hall", "The hall in 3D"],
                ["food", "Snacks and offers"],
                ["soon", "Coming soon"],
                ["visit", "The way to the cinema"],
              ] as const
            ).map(([key, label]) => (
              <fieldset key={key} className="border-line grid gap-4 border-t pt-5">
                <legend className="sr-only">{label}</legend>
                <p className="text-soft text-[15px]">{label}</p>
                <Text
                  name={`${key}Title`}
                  label="Title"
                  defaultValue={home[`${key}Title`]}
                  maxLength={60}
                />
                <Area
                  name={`${key}Text`}
                  label="Text"
                  defaultValue={home[`${key}Text`]}
                  maxLength={300}
                  rows={2}
                  hint={
                    key === "food"
                      ? "Empty: the same message as when people book, see Snacks."
                      : undefined
                  }
                />
              </fieldset>
            ))}
            <Save />
          </Form>
        </Card>
      )}

      {part === "pages" && (
        <Card>
          <Form action={savePages}>
            <Area
              name="questions"
              label="Questions and answers"
              defaultValue={pages.questions}
              rows={14}
              hint="The question on one line, the answer below it, then an empty line."
            />
            <Area
              name="privacy"
              label="Privacy"
              defaultValue={pages.privacy}
              rows={12}
              hint="A line that starts with ## becomes a title."
            />
            <Area
              name="terms"
              label="Terms"
              defaultValue={pages.terms}
              rows={12}
              hint="Let somebody who knows the law read both before you sell tickets."
            />
            <Save />
          </Form>
        </Card>
      )}

      {part === "sales" && (
        <Card
          title="Selling tickets"
          text="Visitors can pay online as soon as PayHere is connected. See Connections."
        >
          <Form action={saveSales}>
            <Switch
              name="counter"
              label="Reserve now, pay at the counter"
              hint="Visitors keep seats without paying. Switched off, they have to pay online."
              defaultChecked={sales.counter}
            />
            <Text
              name="release"
              label="Free again, minutes before the film"
              inputMode="numeric"
              defaultValue={sales.release}
              hint="Reserved seats that nobody has paid can be sold again from then on."
              className="max-w-sm"
            />
            <Area
              name="rules"
              label="Below the button to pay"
              rows={3}
              defaultValue={sales.rules}
              hint="For example until when somebody gets their money back."
            />
            <Save />
          </Form>
        </Card>
      )}

      {part === "samples" && (
        <Card text="A new site would be empty. So it starts with made-up times and sold seats, and says so on every page that shows them.">
          <Form action={saveState}>
            <Switch
              name="sample"
              label="Show made-up times and sold seats"
              defaultChecked={state.sample}
              hint="Switch this off before you sell real tickets."
            />
            <Save />
          </Form>
          <div className="border-line mt-7 border-t pt-6">
            <p className="text-soft mb-4 max-w-2xl text-[15px]">
              When you are ready, take away all of it: the made-up times, the sample films
              that have no real times, the sample food and offers, and the example cinema.
              Everything that you have added or changed stays.
            </p>
            <Do action={removeSamples} sure="Remove all samples? They do not come back.">
              Remove the samples
            </Do>
          </div>
        </Card>
      )}
    </>
  );
}
