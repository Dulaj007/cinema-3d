import type { Metadata } from "next";
import { Badge, Card, Head } from "@/admin/parts";
import { connections } from "@/server/connections";
import { requireAdmin } from "@/server/sessions";

export const metadata: Metadata = { title: "Connections" };

export default async function Page() {
  await requireAdmin();
  return (
    <>
      <Head title="Connections">
        Keys are kept where the site runs and not in the database, so nobody can read them
        here. After a change the site has to start again.
      </Head>
      <div className="grid gap-4 md:gap-5">
        {connections().map(({ name, on, state, text, keys, steps }) => (
          <Card key={name}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-2xl">{name}</h2>
              <Badge tone={on ? "good" : "warn"}>{state}</Badge>
            </div>
            <p className="text-soft mt-2 max-w-3xl leading-relaxed">{text}</p>
            <p className="mt-3 max-w-3xl leading-relaxed">{steps}</p>
            <p className="mt-3 flex flex-wrap gap-2">
              {keys.map((key) => (
                <code key={key} className="bg-night rounded-lg px-2.5 py-1 text-[14px]">
                  {key}
                </code>
              ))}
            </p>
          </Card>
        ))}
      </div>
    </>
  );
}
