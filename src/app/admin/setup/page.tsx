import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Form, Submit, Text } from "@/admin/form";
import { Front } from "@/admin/front";
import { canSetUp, forgetful, needsSetupKey } from "@/server/setup";
import { setUp } from "../actions";

export const metadata: Metadata = { title: "First owner" };

export default async function Page() {
  if (forgetful || !(await canSetUp())) redirect("/admin/login");
  const key = needsSetupKey();
  if (key && !process.env.ADMIN_SETUP_KEY)
    return (
      <Front
        title="One key is missing"
        text={
          <p>
            Set <code>ADMIN_SETUP_KEY</code> to any long random text where the site runs,
            start it again and come back. Without it the first stranger who finds this
            page would own the cinema.
          </p>
        }
      />
    );
  return (
    <Front
      title="Who runs this cinema?"
      text="The first owner can do everything, and can add more people later."
    >
      <Form action={setUp}>
        {key && (
          <Text
            name="key"
            label="Setup key"
            type="password"
            autoComplete="off"
            hint="The text in ADMIN_SETUP_KEY."
          />
        )}
        <Text name="name" label="Your name" autoComplete="name" />
        <Text name="email" label="Email" type="email" autoComplete="username" />
        <Text
          name="password"
          label="Password"
          type="password"
          autoComplete="new-password"
          hint="At least 10 characters. Three random words are good."
        />
        <Submit>Open the panel</Submit>
      </Form>
    </Front>
  );
}
