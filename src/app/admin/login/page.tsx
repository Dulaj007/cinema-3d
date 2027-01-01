import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Form, Submit, Text } from "@/admin/form";
import { Front } from "@/admin/front";
import { currentAdmin } from "@/server/sessions";
import { canSetUp, forgetful } from "@/server/setup";
import { getSite } from "@/server/site";
import { signIn } from "../actions";

export const metadata: Metadata = { title: "Sign in" };

export default async function Page() {
  if (forgetful)
    return (
      <Front
        title="This copy has no memory yet"
        text={
          <>
            <p>
              The site runs with sample data because no database is connected. The admin
              panel opens as soon as there is one.
            </p>
            <ol className="text-text mt-5 grid list-decimal gap-2.5 pl-5">
              <li>
                Open the project on Vercel, go to Storage and create a Postgres (Neon).
              </li>
              <li>
                Connect it to this project. Vercel sets <code>DATABASE_URL</code> by
                itself.
              </li>
              <li>
                Add <code>ADMIN_SETUP_KEY</code> under Settings, Environment Variables:
                any long random text.
              </li>
              <li>Deploy again and open this page.</li>
            </ol>
          </>
        }
      />
    );
  if (await currentAdmin()) redirect("/admin");
  if (await canSetUp()) redirect("/admin/setup");
  const { name } = await getSite();
  return (
    <Front title="Welcome back" text={`Admin panel of ${name.name}`}>
      <Form action={signIn}>
        <Text name="email" label="Email" type="email" autoComplete="username" autoFocus />
        <Text
          name="password"
          label="Password"
          type="password"
          autoComplete="current-password"
        />
        <Submit>Sign in</Submit>
      </Form>
    </Front>
  );
}
