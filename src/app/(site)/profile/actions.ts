"use server";

import * as people from "@/server/people";

const texts = (list: unknown, most: number) =>
  Array.isArray(list) ? list.slice(0, most).map((one) => String(one).slice(0, 100)) : [];

/** Undefined: nobody is signed in here any more. */
export async function meet(
  phone?: Parameters<typeof people.meet>[0],
): Promise<people.Profile | undefined> {
  return people.meet(
    phone && { orders: texts(phone.orders, 50), saved: texts(phone.saved, 200) },
  );
}

export const save = async (film: string, on: boolean) =>
  people.save(String(film).slice(0, 100), on === true);

export async function signOut() {
  await people.endPerson();
}

/** Deletes the profile of whoever asks. */
export async function forgetMe() {
  const me = await people.currentPerson();
  await people.endPerson();
  if (me) await people.forgetPerson(me.id);
}
