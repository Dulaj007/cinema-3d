import { Download, Search as Glass } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Badge, Head, Nothing } from "@/admin/parts";
import { METHOD, STATUS } from "@/lib/orders";
import { rupees } from "@/lib/site";
import { clock, dayAt, monthDay, timeAt } from "@/lib/time";
import { FILTERS, PAGE, findOrders, type Search } from "@/server/order-list";
import { requireAdmin } from "@/server/sessions";

export const metadata: Metadata = { title: "Orders" };

export default async function Page({ searchParams }: { searchParams: Promise<Search> }) {
  await requireAdmin("manager");
  const search = await searchParams;
  const { rows, n, total, page } = await findOrders(search);
  const status = search.status && search.status in FILTERS ? search.status : "all";
  const href = (values: Search, path = "/admin/orders") =>
    `${path}?${new URLSearchParams(
      Object.entries({ ...search, page: "", ...values }).filter(([, value]) => value),
    )}`;
  const field =
    "border-strong bg-panel h-12 min-w-0 rounded-xl border px-3.5 text-[16px]";
  return (
    <>
      <Head
        title="Orders"
        side={
          <a href={href({}, "/admin/orders-export")} className="ghost">
            <Download className="size-[18px]" aria-hidden /> Export
          </a>
        }
      />
      <form className="mb-4 flex flex-wrap gap-2.5">
        <label className="relative min-w-56 flex-1">
          <span className="sr-only">Code, name, phone or email</span>
          <Glass className="text-faint absolute top-3.5 left-3.5 size-5" aria-hidden />
          <input
            name="q"
            type="search"
            defaultValue={search.q}
            placeholder="Code, name, phone or email"
            className={`${field} w-full pl-11`}
          />
        </label>
        <input
          name="day"
          type="date"
          defaultValue={search.day}
          aria-label="Day of the film"
          className={field}
        />
        <button type="submit" className="ghost">
          Find
        </button>
      </form>
      <nav
        aria-label="Filter"
        className="no-scrollbar -mx-4 mb-5 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0"
      >
        {Object.entries(FILTERS).map(([key, { label }]) => (
          <Link
            key={key}
            href={href({ status: key === "all" ? "" : key, q: "" })}
            aria-current={!search.q && key === status ? "page" : undefined}
            className="bg-panel text-soft aria-[current]:bg-text aria-[current]:text-night flex min-h-11 shrink-0 items-center rounded-full px-4 text-[15px] font-medium"
          >
            {label}
          </Link>
        ))}
      </nav>
      {rows.length ? (
        <>
          <p className="text-soft mb-3 text-[15px]">
            {n === 1 ? "1 order" : `${n} orders`}, {rupees(total)}
          </p>
          <ul className="bg-panel divide-line divide-y overflow-hidden rounded-2xl">
            {rows.map(({ order, starts, film, hall, cinema }) => {
              const at = starts.getTime();
              const { label, tone } = STATUS[order.status];
              return (
                <li key={order.id}>
                  <Link
                    href={`/admin/orders/${order.id}`}
                    className="hover:bg-raised grid grid-cols-[1fr_auto] gap-x-4 gap-y-0.5 px-4 py-3 transition-colors md:grid-cols-[8rem_1.2fr_1.6fr_7rem_9.5rem] md:items-center md:px-5"
                  >
                    <span className="font-semibold tabular-nums">{order.id}</span>
                    <span className="order-3 min-w-0 truncate md:order-none">
                      {order.name || (order.seller && `Sold by ${order.seller}`)}
                    </span>
                    <span className="text-soft order-5 col-span-2 min-w-0 truncate text-[15px] md:order-none md:col-span-1">
                      {film}, {monthDay(dayAt(at), true)} {clock(timeAt(at))}, {cinema}{" "}
                      {hall}, {order.seats.length}{" "}
                      {order.seats.length === 1 ? "seat" : "seats"}
                    </span>
                    <span className="order-4 text-right tabular-nums md:order-none">
                      {rupees(order.total)}
                    </span>
                    <span className="order-2 text-right md:order-none">
                      <Badge tone={tone}>
                        {order.status === "paid" ? METHOD[order.method] : label}
                      </Badge>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
          {n > PAGE && (
            <nav aria-label="Pages" className="mt-5 flex items-center justify-between">
              {page > 1 ? (
                <Link href={href({ page: String(page - 1) })} className="ghost">
                  Newer
                </Link>
              ) : (
                <span />
              )}
              <span className="text-soft">
                {page} of {Math.ceil(n / PAGE)}
              </span>
              {page * PAGE < n ? (
                <Link href={href({ page: String(page + 1) })} className="ghost">
                  Older
                </Link>
              ) : (
                <span />
              )}
            </nav>
          )}
        </>
      ) : (
        <Nothing>
          {search.q || search.day ? "No order fits." : "No orders here yet."}
        </Nothing>
      )}
    </>
  );
}
