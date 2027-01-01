import { STEPS, type Step } from "@/lib/steps";
import { allow, caller } from "@/server/limits";
import { dropVisitor, keepStep } from "@/server/visits";

const nothing = () => new Response(null, { status: 204 });
const isId = (id: unknown): id is string =>
  typeof id === "string" && /^[\w-]{20,40}$/.test(id);

async function read(request: Request): Promise<Record<string, unknown>> {
  const text = await request.text();
  if (text.length > 500) return {};
  try {
    const body: unknown = JSON.parse(text);
    return body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

/** A visitor who has said yes got one step further, see lib/count.ts. */
export async function POST(request: Request) {
  const { id, step, film } = await read(request);
  if (!isId(id) || !STEPS.includes(step as Step) || typeof film !== "string")
    return nothing();
  if (await allow(`count:${await caller()}`, 600, 3600))
    await keepStep(id, step as Step, film.slice(0, 100));
  return nothing();
}

/** Somebody has changed their mind. What was counted of them goes away. */
export async function DELETE(request: Request) {
  const { id } = await read(request);
  if (isId(id)) await dropVisitor(id);
  return nothing();
}
