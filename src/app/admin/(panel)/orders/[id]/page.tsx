import { ExternalLink } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Area, Do, Form, Submit } from "@/admin/form";
import { Badge, Card, Head } from "@/admin/parts";
import { METHOD, STATUS } from "@/lib/orders";
import { lineName, seatNames } from "@/lib/seats";
import { rupees, tel } from "@/lib/site";
import { clock, dayAt, monthDay, timeAt, weekday } from "@/lib/time";
import { canMail } from "@/server/mail";
import { orderFull } from "@/server/orders";
import { requireAdmin } from "@/server/sessions";
import { changeOrder } from "../actions";

export const metadata: Metadata = { title: "Order" };

const moment = (date: Date) =>
  `${monthDay(dayAt(date.getTime()))}, ${clock(timeAt(date.getTime()))}`;

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin("manager");
  const { id } = await params;
  const full = await orderFull(decodeURIComponent(id), "id");
  if (!full) notFound();
  const { order, show, hall, film, cinema } = full;
  const starts = show.starts.getTime();
  const { label, tone } = STATUS[order.status];
  const live = ["held", "booked", "paid"].includes(order.status);
  const food = order.lines.some(({ kind }) => kind === "food");
  const values = { id: order.id };
  const facts: [string, React.ReactNode][] = [
    ["Film", film.title],
    [
      "Time",
      `${weekday(dayAt(starts))} ${monthDay(dayAt(starts))}, ${clock(timeAt(starts))}`,
    ],
    ["Where", `${cinema.name}, ${hall.name}`],
    ["Seats", seatNames(order.seats.map((seat) => ({ id: seat })))],
    ["Name", order.name],
    ["Phone", order.phone && <a href={tel(order.phone)}>{order.phone}</a>],
    ["Email", order.email && <a href={`mailto:${order.email}`}>{order.email}</a>],
    ["Ordered", `${moment(order.created)}${order.seller && `, by ${order.seller}`}`],
    ["Seats are kept until", order.until && moment(order.until)],
    [
      "Paid",
      order.paid &&
        `${moment(order.paid)}, ${METHOD[order.method].toLowerCase()}${order.payment && ` (${order.payment})`}`,
    ],
    ["Came in", order.used && moment(order.used)],
    [
      "Food",
      food &&
        (order.served ? `Handed out, ${moment(order.served)}` : "Not handed out yet"),
    ],
  ];
  return (
    <>
      <Head
        title={order.id}
        side={
          <a href={`/order/${order.key}`} target="_blank" className="ghost">
            <ExternalLink className="size-[18px]" aria-hidden /> The ticket
          </a>
        }
      >
        <Badge tone={tone}>{label}</Badge>{" "}
        {order.test && <Badge tone="warn">Test, not valid</Badge>}
      </Head>
      <div className="grid items-start gap-4 md:gap-5 lg:grid-cols-[1.4fr_1fr]">
        <Card>
          <dl className="grid gap-x-8 gap-y-3 sm:grid-cols-[11rem_1fr]">
            {facts
              .filter(([, value]) => value)
              .map(([name, value]) => (
                <div key={name} className="contents">
                  <dt className="text-faint text-[15px]">{name}</dt>
                  <dd className="-mt-2.5 sm:mt-0">{value}</dd>
                </div>
              ))}
          </dl>
          <ul className="border-line mt-6 grid gap-1.5 border-t pt-5">
            {order.lines.map((line, i) => (
              <li key={i} className="text-soft flex justify-between gap-4">
                <span>{lineName(line)}</span>
                <span className="tabular-nums">{rupees(line.amount)}</span>
              </li>
            ))}
            <li className="flex justify-between font-semibold">
              <span>Total</span>
              <span className="tabular-nums">{rupees(order.total)}</span>
            </li>
          </ul>
        </Card>
        <div className="grid gap-4 md:gap-5">
          <Card title="What now?">
            <div className="flex flex-wrap gap-2.5">
              {["booked", "held", "expired"].includes(order.status) && (
                <>
                  <Do action={changeOrder} values={{ ...values, do: "cash" }}>
                    Paid in cash
                  </Do>
                  <Do action={changeOrder} values={{ ...values, do: "card" }}>
                    Paid by card
                  </Do>
                </>
              )}
              {order.status === "refund" && (
                <Do
                  action={changeOrder}
                  values={{ ...values, do: "refunded" }}
                  sure={`Have you paid back ${rupees(order.total)}?`}
                >
                  {rupees(order.total)} are paid back
                </Do>
              )}
              {food && live && order.status !== "held" && (
                <Do
                  action={changeOrder}
                  values={{ ...values, do: order.served ? "unserved" : "served" }}
                >
                  {order.served ? "The food is still here" : "Food handed out"}
                </Do>
              )}
              {order.used && (
                <Do action={changeOrder} values={{ ...values, do: "unused" }}>
                  Make it valid again
                </Do>
              )}
              {order.email && canMail() && (
                <Do action={changeOrder} values={{ ...values, do: "mail" }}>
                  Send the email again
                </Do>
              )}
              {live && (
                <Do
                  action={changeOrder}
                  values={{ ...values, do: "cancel" }}
                  sure={`Cancel ${order.id}? The seats are free for others right away.`}
                >
                  Cancel the order
                </Do>
              )}
            </div>
            {order.status === "refund" && order.method === "payhere" && (
              <p className="text-soft mt-4 text-[15px] leading-relaxed">
                Pay it back in the PayHere portal: Payments, find {order.payment}, Refund.
                Then press the button here.
              </p>
            )}
          </Card>
          <Card title="Note">
            <Form action={changeOrder}>
              <input type="hidden" name="id" value={order.id} />
              <input type="hidden" name="do" value="note" />
              <Area
                name="note"
                label="Only admins can read it"
                defaultValue={order.note}
                rows={3}
              />
              <Submit quiet className="justify-self-start">
                Save
              </Submit>
            </Form>
          </Card>
        </div>
      </div>
    </>
  );
}
