import { asc } from "drizzle-orm";
import type { Metadata } from "next";
import { Choice, Do, Form, Submit, Switch, Text } from "@/admin/form";
import { Badge, Card, Head } from "@/admin/parts";
import { db } from "@/db";
import { admins, type Role } from "@/db/schema";
import { dayAt, monthDay } from "@/lib/time";
import { requireAdmin } from "@/server/sessions";
import { removeAdmin, saveAdmin } from "../../actions";

export const metadata: Metadata = { title: "Admins" };

const roles: Record<Role, { name: string; text: string }> = {
  owner: { name: "Owner", text: "Everything, also admins and payments" },
  manager: { name: "Manager", text: "Films, times, snacks, offers and orders" },
  door: { name: "Door", text: "Checks tickets at the entrance, nothing else" },
};

function Roles({ value = "manager" }: { value?: Role }) {
  return (
    <Choice name="role" label="Role" defaultValue={value}>
      {Object.entries(roles).map(([role, { name, text }]) => (
        <option key={role} value={role}>
          {name}: {text}
        </option>
      ))}
    </Choice>
  );
}

export default async function Page() {
  const me = await requireAdmin();
  const all = await (
    await db()
  )
    .select({
      id: admins.id,
      name: admins.name,
      email: admins.email,
      role: admins.role,
      active: admins.active,
      seen: admins.seen,
    })
    .from(admins)
    .orderBy(asc(admins.created));
  return (
    <>
      <Head title="Admins">
        Everybody gets an own account. So you can see who changed what, and lock one
        without changing the password of all.
      </Head>
      <div className="grid gap-4 md:gap-5">
        <ul className="grid gap-3">
          {all.map(({ id, name, email, role, active, seen }) => (
            <li key={id} className="bg-panel rounded-2xl">
              <details className="group">
                <summary className="flex min-h-18 cursor-pointer list-none flex-wrap items-center gap-x-4 gap-y-1 p-4 md:px-6 [&::-webkit-details-marker]:hidden">
                  <span className="min-w-0 flex-1">
                    <span className="font-display block text-lg font-semibold">
                      {name} {id === me.id && <Badge>You</Badge>}
                    </span>
                    <span className="text-soft block truncate text-[15px]">{email}</span>
                  </span>
                  <span className="text-faint text-[14px]">
                    {seen
                      ? `Last seen ${monthDay(dayAt(seen.getTime()))}`
                      : "Has not signed in yet"}
                  </span>
                  <Badge tone={active ? "good" : "bad"}>
                    {active ? roles[role].name : "Locked"}
                  </Badge>
                </summary>
                <div className="border-line border-t p-4 md:p-6">
                  <Form action={saveAdmin} className="grid gap-5 md:grid-cols-2">
                    <input type="hidden" name="id" value={id} />
                    <Text name="name" label="Name" defaultValue={name} />
                    <Text name="email" label="Email" type="email" defaultValue={email} />
                    <Roles value={role} />
                    <Text
                      name="password"
                      label="New password"
                      type="password"
                      autoComplete="new-password"
                      hint="Leave it empty to keep the old one."
                    />
                    <Switch
                      name="active"
                      label="May sign in"
                      defaultChecked={active}
                      className="md:col-span-2"
                    />
                    <Submit className="justify-self-start">Save</Submit>
                  </Form>
                  {id !== me.id && (
                    <div className="mt-4">
                      <Do
                        action={removeAdmin}
                        values={{ id }}
                        sure={`Remove ${name}? What ${name} did stays in the list of changes.`}
                      >
                        Remove
                      </Do>
                    </div>
                  )}
                </div>
              </details>
            </li>
          ))}
        </ul>
        <Card title="Add somebody">
          <Form action={saveAdmin} reset className="grid gap-5 md:grid-cols-2">
            <Text name="name" label="Name" autoComplete="off" />
            <Text name="email" label="Email" type="email" autoComplete="off" />
            <Roles />
            <Text
              name="password"
              label="First password"
              type="password"
              autoComplete="new-password"
              hint="They can change it under My account."
            />
            <Submit className="justify-self-start">Add</Submit>
          </Form>
        </Card>
      </div>
    </>
  );
}
