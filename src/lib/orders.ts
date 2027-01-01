/**
 * held:      somebody is paying right now, the seats are kept for some minutes
 * booked:    reserved, will be paid at the counter
 * paid:      paid, or free
 * expired:   nobody paid in time
 * cancelled: cancelled, and nothing has to be paid back
 * refund:    the money has to be paid back
 * refunded:  it was paid back
 */
export type Status =
  "held" | "booked" | "paid" | "expired" | "cancelled" | "refund" | "refunded";

/** How somebody pays. test: nothing is charged. free: guests, and seats that are broken. */
export type Method = "payhere" | "counter" | "cash" | "card" | "free" | "test";

export const STATUS: Record<
  Status,
  { label: string; tone: "good" | "warn" | "bad" | "calm" }
> = {
  held: { label: "Paying now", tone: "calm" },
  booked: { label: "Pays at the counter", tone: "warn" },
  paid: { label: "Paid", tone: "good" },
  expired: { label: "Not paid in time", tone: "calm" },
  cancelled: { label: "Cancelled", tone: "calm" },
  refund: { label: "Pay back", tone: "bad" },
  refunded: { label: "Paid back", tone: "calm" },
};

export const METHOD: Record<Method, string> = {
  payhere: "Online",
  counter: "At the counter",
  cash: "Cash",
  card: "Card at the counter",
  free: "Free",
  test: "Test",
};

/** Seats of these orders are gone. */
export const KEEPS: Status[] = ["held", "booked", "paid"];

/** Minutes that somebody has to pay online. */
export const HOLD = 15;

const letters = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/** Easy to read out loud on the phone: no 0, O, 1 or I. A billion different ones. */
export const newCode = () =>
  `C3-${Array.from(crypto.getRandomValues(new Uint8Array(6)), (n) => letters[n % letters.length]).join("")}`;

/** The code in what a scanner has read or somebody has typed. */
export function codeIn(text: string): string {
  const clean = text.toUpperCase().trim();
  const found = clean.match(/C3-?\s?([A-HJ-NP-Z2-9]{5,6})(?![A-Z0-9])/)?.[1];
  const bare = /^[A-HJ-NP-Z2-9]{6}$/.test(clean) ? clean : undefined;
  return found || bare ? `C3-${found ?? bare}` : "";
}
