import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import type { OrderRow } from "@/db/schema";
import { SITE_URL } from "./url";

/**
 * PayHere takes cards and wallets in Sri Lanka. The visitor pays on their page, and PayHere tells
 * our server about it with a signed message (app/api/payhere). What the browser says on the way
 * back is never believed.
 * https://support.payhere.lk/api-&-mobile-sdk/checkout-api
 */
const env = () => ({
  merchant: process.env.PAYHERE_MERCHANT_ID?.trim() ?? "",
  secret: process.env.PAYHERE_MERCHANT_SECRET?.trim() ?? "",
  sandbox: /^(1|true|yes)$/i.test(process.env.PAYHERE_SANDBOX ?? ""),
});

/** live: real money. sandbox: the test system of PayHere. */
export function payhere(): "live" | "sandbox" | undefined {
  const { merchant, secret, sandbox } = env();
  return merchant && secret ? (sandbox ? "sandbox" : "live") : undefined;
}

const md5 = (text: string) => createHash("md5").update(text).digest("hex").toUpperCase();
const money = (rupees: number) => rupees.toFixed(2);

/** Their system cannot read emojis and a few other signs. */
const plain = (text: string, most = 50) =>
  text
    .replace(/[^\p{L}\p{M}\p{N} .,'&()/:+-]/gu, "")
    .replace(/[\u{10000}-\u{10ffff}]/gu, "")
    .trim()
    .slice(0, most);

/** The form that takes somebody to the payment page. */
export function checkout(order: OrderRow, title: string, town: string) {
  const { merchant, secret, sandbox } = env();
  const amount = money(order.total);
  const [first, ...rest] = plain(order.name).split(" ");
  const page = `${SITE_URL}/order/${order.key}`;
  return {
    action: `https://${sandbox ? "sandbox" : "www"}.payhere.lk/pay/checkout`,
    fields: {
      merchant_id: merchant,
      return_url: `${page}?from=payment`,
      cancel_url: `${page}?from=cancel`,
      notify_url: `${SITE_URL}/api/payhere`,
      order_id: order.id,
      items: plain(
        `${title}, ${order.seats.length} tickets${order.lines.some(({ kind }) => kind === "food") ? " and food" : ""}`,
        120,
      ),
      currency: "LKR",
      amount,
      first_name: first || "Guest",
      last_name: rest.join(" ") || "-",
      email: order.email,
      phone: order.phone,
      // They need an address. We do not, so nobody is asked for one.
      address: plain(town) || "Sri Lanka",
      city: plain(town) || "Colombo",
      country: "Sri Lanka",
      hash: md5(merchant + order.id + amount + "LKR" + md5(secret)),
    } as Record<string, string>,
  };
}

export interface Notice {
  order: string;
  payment: string;
  amount: number;
  /** 2: paid. 0: not decided yet. -1: cancelled. -2: failed. -3: taken back by the bank. */
  code: number;
  method: string;
  message: string;
}

/** Reads a message from PayHere. Undefined when it is not from them, or not for us. */
export function readNotice(data: Record<string, string>): Notice | undefined {
  const { merchant, secret } = env();
  if (!merchant || !secret || data.merchant_id !== merchant) return undefined;
  const signed = md5(
    merchant +
      data.order_id +
      data.payhere_amount +
      data.payhere_currency +
      data.status_code +
      md5(secret),
  );
  const [ours, theirs] = [signed, String(data.md5sig ?? "")].map((text) =>
    Buffer.from(text),
  );
  if (ours.length !== theirs.length || !timingSafeEqual(ours, theirs)) return undefined;
  if (data.payhere_currency !== "LKR") return undefined;
  return {
    order: data.order_id,
    payment: data.payment_id ?? "",
    amount: Number(data.payhere_amount),
    code: Number(data.status_code),
    method: data.method ?? "",
    message: data.status_message ?? "",
  };
}
