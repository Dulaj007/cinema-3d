import "server-only";
import { revalidatePath } from "next/cache";

/** After a change in the admin panel every page of the site is built again when it is asked for. */
export const changed = () => revalidatePath("/", "layout");
