import { desc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import { Do, Form, Submit, Text } from "@/admin/form";
import { Badge, Card, Head } from "@/admin/parts";
import { db } from "@/db";
import { sessions } from "@/db/schema";
import { dayAt, monthDay } from "@/lib/time";
import { requireAdmin } from "@/server/sessions";
import { changePassword, signOut, signOutOthers } from "../../actions";

export const metadata: Metadata = { title: "My account" };

export default async function Page() {
  const me = await requireAdmin("manager", "door");
  const devices = await (
    await db()
  )
    .select()
    .from(sessions)
    .where(eq(sessions.admin, me.id))
    .orderBy(desc(sessions.created));
  return (
    <>
      <Head title="My account" side={<Do action={signOut}>Sign out</Do>}>
        {me.name}, {me.email}
      </Head>
      <div className="grid items-start gap-4 md:grid-cols-2 md:gap-5">
        <Card title="Change the password">
          <Form action={changePassword} reset>
            <Text
              name="old"
              label="Current password"
              type="password"
              autoComplete="current-password"
            />
            <Text
              name="password"
              label="New password"
              type="password"
              autoComplete="new-password"
              hint="At least 10 characters."
            />
            <Submit className="justify-self-start">Change</Submit>
          </Form>
        </Card>
        <Card title="Signed in on">
          <ul className="divide-line divide-y">
            {devices.map(({ token, device, created }) => (
              <li key={token} className="flex items-center justify-between gap-4 py-2.5">
                <span>
                  {device || "Unknown device"}
                  <span className="text-faint block text-[14px]">
                    since {monthDay(dayAt(created.getTime()))}
                  </span>
                </span>
                {token === me.session && <Badge tone="good">This one</Badge>}
              </li>
            ))}
          </ul>
          {devices.length > 1 && (
            <div className="mt-4">
              <Do action={signOutOthers}>Sign out the others</Do>
            </div>
          )}
        </Card>
      </div>
    </>
  );
}
