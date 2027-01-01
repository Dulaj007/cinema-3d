"use client";

import { Loader2, Sparkles } from "lucide-react";
import { useState, useTransition } from "react";
import { findFilm, saveFilm } from "@/app/admin/(panel)/films/actions";
import type { FilmRow } from "@/db/schema";
import type { Candidate, Found } from "@/server/lookup";
import { Area, Choice, Form, Submit, Switch, Text } from "./form";
import { Card } from "./parts";
import { PictureField } from "./picture";

type Facts = Partial<FilmRow>;

/** Everything about one film. A link fills in most of it. */
export function FilmForm({ film, tmdb }: { film?: FilmRow; tmdb: boolean }) {
  const [facts, setFacts] = useState<Facts>(film ?? {});
  const [round, setRound] = useState(0);
  const [source, setSource] = useState("");

  const take = (found: Found) => {
    const { source, poster, wide, ...rest } = found;
    // What the database does not know stays as it is.
    const known = Object.fromEntries(
      Object.entries(rest).filter(([, value]) =>
        Array.isArray(value) ? value.length : value,
      ),
    );
    setFacts({
      ...facts,
      ...known,
      poster: facts.poster || poster,
      wide: facts.wide || wide,
    });
    setSource(source);
    setRound(round + 1);
  };

  return (
    <div className="grid gap-4 md:gap-5">
      <Lookup tmdb={tmdb} onFound={take} />
      {source && (
        <p role="status" className="text-soft px-1 text-[15px]">
          Filled in from {source === "TMDB" ? "TMDB" : "Wikidata and Wikipedia"}. Please
          read it before you save
          {source === "Wikidata" &&
            ", and write the story in your own words: the text belongs to the authors of Wikipedia"}
          .
        </p>
      )}
      <Form
        key={round}
        action={saveFilm}
        className="grid items-start gap-4 md:gap-5 lg:grid-cols-[1fr_20rem]"
      >
        <input type="hidden" name="slug" value={film?.slug ?? ""} />
        <div className="grid gap-4 md:gap-5">
          <Card title="The film">
            <div className="grid gap-5 md:grid-cols-2">
              <Text
                name="title"
                label="Name"
                defaultValue={facts.title}
                className="md:col-span-2"
              />
              <Text
                name="line"
                label="One line about it"
                hint="Large on the home page. Short is better."
                defaultValue={facts.line}
                className="md:col-span-2"
              />
              <Area
                name="story"
                label="Story"
                rows={5}
                defaultValue={facts.story}
                className="md:col-span-2"
              />
              <Text
                name="genres"
                label="Genres"
                hint="Divided by commas."
                defaultValue={facts.genres?.join(", ")}
              />
              <Text
                name="languages"
                label="Languages"
                hint="Divided by commas. They can be chosen for every time."
                defaultValue={facts.languages?.join(", ")}
              />
              <Text
                name="runtime"
                label="Length in minutes"
                inputMode="numeric"
                defaultValue={facts.runtime ?? ""}
              />
              <Text
                name="rating"
                label="Rating"
                placeholder="PG"
                defaultValue={facts.rating}
              />
              <Text name="director" label="Director" defaultValue={facts.director} />
              <Text name="country" label="Country" defaultValue={facts.country} />
              <Area
                name="cast"
                label="Actors"
                rows={3}
                hint="Divided by commas, the most famous ones first."
                defaultValue={facts.cast?.join(", ")}
                className="md:col-span-2"
              />
              <Text
                name="trailer"
                label="Trailer on YouTube"
                placeholder="https://www.youtube.com/watch?v=…"
                hint="Plays on the page of the film."
                defaultValue={
                  facts.trailer && `https://www.youtube.com/watch?v=${facts.trailer}`
                }
              />
              <Text
                name="imdb"
                label="Number at IMDb"
                placeholder="tt1234567"
                defaultValue={facts.imdb}
              />
            </div>
          </Card>
        </div>
        <div className="grid gap-4 md:gap-5">
          <Card title="On the site">
            <div className="grid gap-5">
              <Release value={film || facts.release ? facts.release : undefined} />
              <Switch
                name="shown"
                label="Visible"
                hint="Switched off, nobody finds the film."
                defaultChecked={!facts.hidden}
              />
            </div>
          </Card>
          <Card title="Pictures">
            <div className="grid gap-5">
              <PictureField
                name="poster"
                label="Poster"
                ratio="2 / 3"
                value={facts.poster}
                hint="Upright, 720 x 1080 or larger."
                className="max-w-52"
              />
              <PictureField
                name="wide"
                label="Still"
                ratio="16 / 9"
                value={facts.wide}
                hint="Wide and without text, 1920 x 1080 or larger. It is also shown on the screen of the 3D hall."
              />
              <Choice
                name="focus"
                label="Important part of the still"
                defaultValue={facts.focus ?? "50% 50%"}
              >
                {facts.focus &&
                  !["25% 40%", "50% 50%", "75% 40%"].includes(facts.focus) && (
                    <option value={facts.focus}>As it is now</option>
                  )}
                <option value="25% 40%">Left</option>
                <option value="50% 50%">Middle</option>
                <option value="75% 40%">Right</option>
              </Choice>
              <Text
                name="accent"
                label="Colour"
                type="color"
                defaultValue={facts.accent ?? "#ff8f45"}
                hint="New pictures bring their own. Change it here if you do not like it."
              />
              <input type="hidden" name="accent-was" value={facts.accent ?? "#ff8f45"} />
            </div>
          </Card>
          <Submit className="w-full">{film ? "Save" : "Add the film"}</Submit>
        </div>
      </Form>
    </div>
  );
}

function Release({ value }: { value?: string }) {
  const [unknown, setUnknown] = useState(value === "");
  return (
    <>
      <Text
        name="release"
        label="First day"
        type="date"
        disabled={unknown}
        defaultValue={value}
        hint="Before this day the film is under Coming soon. After it, it is on as long as it has times."
      />
      <Switch
        name="unknown"
        label="Coming soon, day not known yet"
        checked={unknown}
        onChange={(event) => setUnknown(event.target.checked)}
      />
    </>
  );
}

function Lookup({ tmdb, onFound }: { tmdb: boolean; onFound: (film: Found) => void }) {
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [list, setList] = useState<Candidate[]>([]);
  const [busy, start] = useTransition();
  const ask = (wanted: string) =>
    start(async () => {
      const answer = await findFilm(wanted);
      setError("error" in answer ? answer.error : "");
      setList("candidates" in answer ? answer.candidates : []);
      if ("film" in answer) onFound(answer.film);
    });
  return (
    <Card
      title="Fill it in from a link"
      text={
        tmdb
          ? "Paste the address of the film on IMDb or TMDB, or type its name. Facts, trailer and pictures come from TMDB."
          : "Paste the address of the film on IMDb or Wikipedia, or type its name. Facts come from Wikidata. Pictures come along too once TMDB is connected (see Connections)."
      }
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          ask(text);
        }}
        className="flex flex-col gap-3 sm:flex-row"
      >
        <input
          aria-label="Link or name of the film"
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="https://www.imdb.com/title/tt…"
          className="border-strong bg-night placeholder:text-faint h-12 min-w-0 flex-1 rounded-xl border px-3.5 text-[16px]"
        />
        <button type="submit" disabled={busy || !text.trim()} className="ghost shrink-0">
          {busy ? (
            <Loader2 className="size-5 animate-spin" aria-hidden />
          ) : (
            <Sparkles className="text-glow size-5" aria-hidden />
          )}
          Fill in
        </button>
      </form>
      <div aria-live="polite">
        {error && <p className="mt-3 text-[15px] text-[#ff8ba5]">{error}</p>}
        {list.length > 0 && (
          <div className="mt-4">
            <p className="text-soft text-[15px]">Which one is it?</p>
            <ul className="mt-2 grid gap-2">
              {list.map(({ link, title, note }) => (
                <li key={link}>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => ask(link)}
                    className="bg-raised w-full rounded-xl px-4 py-2.5 text-left hover:brightness-125"
                  >
                    <span className="block font-medium">{title}</span>
                    <span className="text-soft block text-[14px]">{note}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </Card>
  );
}
