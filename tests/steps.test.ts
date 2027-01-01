import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DELETE, POST } from "@/app/api/count/route";
import { db } from "@/db";
import { films, visits } from "@/db/schema";
import { reached, worst } from "@/lib/steps";
import { addDays, dayAt } from "@/lib/time";
import { dropOldVisits, keepStep, numbers } from "@/server/visits";

vi.mock("next/headers", () => ({ headers: async () => new Headers() }));

const NIMAL = "nimal-0123456789-abcdef";
const KAMALA = "kamala-0123456789-abcde";
const today = dayAt(Date.now());
const ask = (body: unknown, method = "POST") =>
  new Request("http://localhost/api/count", {
    method,
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
const all = async () => (await db()).select().from(visits);

beforeEach(async () => {
  await (await db()).delete(visits);
});

describe("steps", () => {
  it("count everybody who got at least so far", () => {
    expect(reached([5, 0, 3, 1, 2])).toEqual([11, 6, 6, 3, 2]);
    expect(reached([0, 0])).toEqual([0, 0]);
  });
  it("know where most people leave", () => {
    expect(worst([11, 6, 6, 3, 2])).toEqual({ at: 0, lost: 5 });
    expect(worst([4, 4, 4])).toBeUndefined();
  });
});

describe("the counter", () => {
  it("takes steps that make sense, and nothing else", async () => {
    for (const body of [
      { id: NIMAL, step: "visit", film: "" },
      { id: NIMAL, step: "film", film: "shrek-5" },
      { id: NIMAL, step: "film", film: "shrek-5" },
      { id: NIMAL, step: "film", film: "no-such-film" },
      { id: NIMAL, step: "film", film: "" },
      { id: NIMAL, step: "visit", film: "shrek-5" },
      { id: NIMAL, step: "fly", film: "shrek-5" },
      { id: "short", step: "visit", film: "" },
      { id: [NIMAL], step: "visit", film: "" },
      { id: NIMAL, step: "film", film: 5 },
      "null",
      "{",
      "x".repeat(1000),
    ])
      expect((await POST(ask(body))).status).toBe(204);
    expect((await all()).map(({ film, step }) => [film, step]).sort()).toEqual([
      ["", 0],
      ["shrek-5", 1],
    ]);
  });

  it("forgets somebody who asks for it, and everybody after a year", async () => {
    await keepStep(NIMAL, "visit", "");
    await keepStep(KAMALA, "visit", "");
    await DELETE(ask({ id: NIMAL }, "DELETE"));
    expect((await all()).map(({ visitor }) => visitor)).toEqual([KAMALA]);
    await (await db()).update(visits).set({ day: addDays(today, -401) });
    await dropOldVisits();
    expect(await all()).toHaveLength(0);
  });
});

describe("the numbers", () => {
  it("are about people and not about clicks", async () => {
    const [one, two] = (await (await db()).select({ slug: films.slug }).from(films)).map(
      ({ slug }) => slug,
    );
    for (const step of ["visit", "film", "time", "seats", "pay", "done"] as const)
      await keepStep(NIMAL, step, step === "visit" ? "" : one);
    await keepStep(NIMAL, "film", two);
    // Kamala started with a time on the front page, and came back on another day.
    await keepStep(KAMALA, "time", one);
    await (
      await db()
    )
      .update(visits)
      .set({ day: addDays(today, -3) })
      .where(eq(visits.visitor, KAMALA));
    await keepStep(KAMALA, "seats", one);

    const sum = await numbers(7);
    expect(sum.visitors).toBe(2);
    expect(sum.people).toEqual([2, 2, 2, 1, 1]);
    expect(sum.days).toHaveLength(7);
    expect(sum.days.map(({ n }) => n)).toEqual([0, 0, 0, 1, 0, 0, 2]);
    expect(sum.films.map(({ slug, people }) => [slug, people])).toEqual([
      [one, [2, 2, 2, 1, 1]],
      [two, [1, 0, 0, 0, 0]],
    ]);
    const single = await numbers(7, two);
    expect([single.visitors, single.people]).toEqual([1, [1, 0, 0, 0, 0]]);
    expect((await numbers(1)).visitors).toBe(2);
  });
});
