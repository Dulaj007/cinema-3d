import type { NextRequest } from "next/server";
import { foodNames } from "@/lib/extras";
import { METHOD, STATUS } from "@/lib/orders";
import { dayAt, timeAt } from "@/lib/time";
import { findOrders } from "@/server/order-list";
import { note, requireAdmin } from "@/server/sessions";

/** A spreadsheet runs what starts with one of these signs. A phone number may. */
const cell = (value: string | number) => {
  const text = String(value);
  const safe = /^[=@\t\r-]|^\+(?!\d+$)/.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
};

/** The orders of a search as a table for Excel or Google Sheets. */
export async function GET(request: NextRequest) {
  const me = await requireAdmin("manager");
  const { rows } = await findOrders(
    { ...Object.fromEntries(request.nextUrl.searchParams), page: "1" },
    20_000,
  );
  const date = (value: Date | null) =>
    value ? `${dayAt(value.getTime())} ${timeAt(value.getTime())}` : "";
  const table = [
    [
      "Code",
      "Status",
      "Paid how",
      "Test",
      "Film",
      "Show",
      "Cinema",
      "Hall",
      "Seats",
      "Adults",
      "Children",
      "Snacks",
      "Offer",
      "Rupees",
      "Name",
      "Phone",
      "Email",
      "Ordered",
      "Paid",
      "Came in",
      "Payment number",
      "Sold by",
    ],
    ...rows.map(({ order, starts, film, hall, cinema }) => [
      order.id,
      STATUS[order.status].label,
      METHOD[order.method],
      order.test ? "yes" : "",
      film,
      date(starts),
      cinema,
      hall,
      order.seats.join(" "),
      order.party.adults,
      order.party.children,
      foodNames(order.lines),
      order.lines.find(({ kind }) => kind === "offer")?.label ?? "",
      order.total,
      order.name,
      order.phone,
      order.email,
      date(order.created),
      date(order.paid),
      date(order.used),
      order.payment,
      order.seller,
    ]),
  ];
  await note(me, `exported ${rows.length} orders`);
  // The first sign tells Excel that Sinhala and Tamil names are in here.
  return new Response(
    `\ufeff${table.map((row) => row.map(cell).join(",")).join("\r\n")}`,
    {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="orders-${dayAt(Date.now())}.csv"`,
      },
    },
  );
}
