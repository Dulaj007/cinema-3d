"use server";

import { refresh } from "next/cache";
import { reader, type State } from "@/admin/state";
import { forgetPerson } from "@/server/people";
import { note, requireAdmin } from "@/server/sessions";

/** For somebody who asks the cinema to delete what it knows about them. */
export async function removePerson(_: State, data: FormData): Promise<State> {
  const me = await requireAdmin();
  const { text } = reader(data);
  await forgetPerson(text("id"));
  await note(me, "deleted the profile of a visitor");
  refresh();
  return { ok: "The profile is deleted." };
}
