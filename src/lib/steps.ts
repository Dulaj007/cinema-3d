/** How far somebody gets, from a look at a film to the ticket. */
export const STEPS = ["visit", "film", "time", "seats", "pay", "done"] as const;
export type Step = (typeof STEPS)[number];

/** Who did it, for the admin panel. The first one is about the whole site. */
export const STEP_NAMES: Record<Exclude<Step, "visit">, string> = {
  film: "Looked at a film",
  time: "Chose a time",
  seats: "Chose seats",
  pay: "Went to pay",
  done: "Got tickets",
};

/**
 * People by the last step they took become people who got at least that far. Somebody who starts
 * with a time from the front page has looked at the film as well.
 */
export function reached(last: readonly number[]): number[] {
  const sums = [...last];
  for (let i = sums.length - 2; i >= 0; i--) sums[i] += sums[i + 1];
  return sums;
}

/** Where most people give up: the step they reached and how many went no further. */
export function worst(
  people: readonly number[],
): { at: number; lost: number } | undefined {
  let found: { at: number; lost: number } | undefined;
  for (let at = 0; at < people.length - 1; at++) {
    const lost = people[at] - people[at + 1];
    if (lost > 0 && lost > (found?.lost ?? 0)) found = { at, lost };
  }
  return found;
}
