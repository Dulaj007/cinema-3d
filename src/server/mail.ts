import "server-only";
import { foodNames } from "@/lib/extras";
import { seatNames } from "@/lib/seats";
import { rupees } from "@/lib/site";
import { clock, dayAt, monthDay, timeAt, weekday } from "@/lib/time";
import type { FullOrder } from "./orders";
import { getSite } from "./site";
import { SITE_URL } from "./url";

/** Emails go through Resend, which is free for small numbers. Without a key nothing is sent. */
export const canMail = () => Boolean(process.env.RESEND_API_KEY && process.env.MAIL_FROM);

const safe = (text: string) =>
  text.replace(/[&<>"]/g, (sign) => `&#${sign.charCodeAt(0)};`);

/**
 * The ticket, or the news that it was cancelled or has a new time. An email that fails never
 * stops a sale.
 */
export async function mailTicket(
  { order, show, hall, film, cinema }: FullOrder,
  moved = false,
) {
  if (!canMail() || !order.email) return false;
  const {
    name: { name },
    food: { way },
  } = await getSite();
  const starts = show.starts.getTime();
  const day = dayAt(starts);
  const gone = order.status !== "paid" && order.status !== "booked";
  const food = foodNames(order.lines);
  const facts = [
    `${weekday(day)} ${monthDay(day)}, ${clock(timeAt(starts))}`,
    `${cinema.name}, ${hall.name}`,
    `Seats ${seatNames(order.seats.map((id) => ({ id })))}`,
    ...(food
      ? [
          way === "seat"
            ? `${food}, brought to your seat`
            : `${food}, at the counter with this ticket`,
        ]
      : []),
    `${rupees(order.total)}${order.status === "booked" ? ", to pay at the counter" : ""}`,
    `Ticket ${order.id}`,
  ];
  const title = gone
    ? `Cancelled: ${film.title}`
    : moved
      ? `New time: ${film.title}, ${clock(timeAt(starts))}`
      : `Your tickets for ${film.title}`;
  const words = gone
    ? order.status === "refund"
      ? "This order was cancelled. You get your money back the way you paid."
      : "This order was cancelled."
    : moved
      ? "The film starts at another time than before. Your seats stay the same. If you cannot come, please call the cinema."
      : "Open your ticket on your phone and show the code at the entrance.";
  const link = `${SITE_URL}/order/${order.key}`;
  try {
    const answer = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      signal: AbortSignal.timeout(6000),
      body: JSON.stringify({
        from: process.env.MAIL_FROM,
        to: [order.email],
        ...(cinema.email && { reply_to: cinema.email }),
        subject: `${title}${order.test ? " (test, not valid)" : ""}`,
        text: `${title}\n\n${facts.join("\n")}\n\n${words}\n${link}\n\n${name}`,
        html: `<div style="font-family:system-ui,sans-serif;max-width:32rem;margin:auto;padding:1.5rem;color:#1d1420"><h1 style="font-size:1.6rem;margin:0 0 1rem">${safe(title)}</h1><p style="line-height:1.7;margin:0 0 1rem">${facts.map(safe).join("<br>")}</p><p>${words}</p><p style="margin:1.5rem 0"><a href="${link}" style="background:#ff8f45;color:#240a02;padding:.8rem 1.4rem;border-radius:99px;text-decoration:none;font-weight:600">Open</a></p><p style="color:#65565c">${safe(name)}</p></div>`,
      }),
    });
    if (!answer.ok) console.error("Email:", answer.status, await answer.text());
    return answer.ok;
  } catch (error) {
    console.error("Email:", error);
    return false;
  }
}
