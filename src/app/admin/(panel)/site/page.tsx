import type { Metadata } from "next";
import Link from "next/link";
import { Area, Do, Form, Submit, Switch, Text } from "@/admin/form";
import { Card, Head } from "@/admin/parts";
import { PictureField } from "@/admin/picture";
import { requireAdmin } from "@/server/sessions";
import { getSite } from "@/server/site";
import {
  removeSamples,
  saveContact,
  saveHome,
  saveName,
  savePages,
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
  const { name, search, contact, home, pages, state } = site;
  return (
    <>
      <Head title="Name and texts">Everything the site says about itself.</Head>
      <nav
        aria-label="Parts"
        className="-mx-4 mb-5 flex [scrollbar-width:none] gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-wrap md:px-0"
      >
        {Object.entries(parts).map(([key, label]) => (
          <Link
            key={key}
            href={`/admin/site?part=${key}`}
            aria-current={key === part ? "page" : undefined}
            className="bg-panel text-soft aria-[current]:bg-text aria-[current]:text-night flex min-h-11 shrink-0 items-center rounded-full px-4.5 text-[15px] font-medium"
          >
            {label}
          </Link>
        ))}
      </nav>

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
              that have no real times, and the example cinema. Your own films, cinemas and
              times stay.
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
