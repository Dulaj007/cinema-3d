import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Form, Submit, Text } from "@/admin/form";
import { Front } from "@/admin/front";
import { GoogleButton } from "@/components/google";
import { hasGoogle } from "@/server/google";
import { currentAdmin } from "@/server/sessions";
import { canSetUp, forgetful } from "@/server/setup";
import { getSite } from "@/server/site";
import { signIn } from "../actions";

export const metadata: Metadata = { title: "Sign in" };

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ problem?: string }>;
}) {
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
  const [{ name }, { problem }] = await Promise.all([getSite(), searchParams]);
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
      {hasGoogle() && (
        <div className="border-line mt-6 border-t pt-6">
          <GoogleButton admin />
          <p className="text-faint mt-3 text-[14px]">
            For admins whose email address is a Google account.
          </p>
        </div>
      )}
      {problem && (
        <p role="alert" className="mt-4 text-[#ff8ba5]">
          {problem === "stranger"
            ? "No admin has this email address. Ask the owner to add you."
            : "Signing in did not work. Please try again."}
        </p>
      )}
    </Front>
  );
}
