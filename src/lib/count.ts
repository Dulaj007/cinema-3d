"use client";

import { useEffect, useSyncExternalStore } from "react";
import type { Step } from "./steps";
import { dayAt } from "./time";

/**
 * Counts how far people get, if they have said yes. Until then nothing is sent and nothing is
 * kept. The number that stands for somebody is random, and it is not connected with a name, a
 * profile or a ticket.
 */
const KEY = "cinema3d:count";
/** After a year the question comes again, whatever the answer was. */
const YEAR = 365 * 24 * 3_600_000;

interface Answer {
  say: "yes" | "no";
  at: number;
  id?: string;
}

let known: Answer | null | undefined;
const listeners = new Set<() => void>();
const sent = new Set<string>();
/** What has happened on this page before the answer. */
let waiting: { step: Step; film: string }[] = [];

function read(): Answer | null {
  if (known !== undefined) return known;
  known = null;
  try {
    const stored: Answer | null = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (stored?.say && Date.now() - stored.at < YEAR) known = stored;
  } catch {}
  // Some browsers say no for their owner.
  if (!known && (navigator as { globalPrivacyControl?: boolean }).globalPrivacyControl)
    known = { say: "no", at: 0 };
  return known;
}

function send(body: object, method = "POST") {
  // Arrives even when the page is left in the same moment.
  fetch("/api/count", {
    method,
    keepalive: true,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }).catch(() => {});
}

export function count(step: Step, film = "") {
  const answer = read();
  if (answer?.say === "no") return;
  if (!answer) {
    waiting.push({ step, film });
    return;
  }
  const key = `${dayAt(Date.now())} ${step} ${film}`;
  if (sent.has(key)) return;
  sent.add(key);
  send({ id: answer.id, step, film });
}

export function answer(say: Answer["say"]) {
  const before = read();
  known = {
    say,
    at: Date.now(),
    ...(say === "yes" && { id: before?.id ?? crypto.randomUUID() }),
  };
  try {
    localStorage.setItem(KEY, JSON.stringify(known));
  } catch {}
  if (say === "no" && before?.id) send({ id: before.id }, "DELETE");
  if (say === "no") sent.clear();
  const late = waiting;
  waiting = [];
  if (say === "yes") late.forEach(({ step, film }) => count(step, film));
  listeners.forEach((listener) => listener());
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

/** "yes", "no", or null when nobody has asked yet. Undefined until the browser has looked. */
export const useAnswer = () =>
  useSyncExternalStore(
    subscribe,
    () => read()?.say ?? null,
    () => undefined,
  );

/** Counts once the page is there. */
export function Count({ step, film }: { step: Step; film?: string }) {
  useEffect(() => count(step, film), [step, film]);
  return null;
}
