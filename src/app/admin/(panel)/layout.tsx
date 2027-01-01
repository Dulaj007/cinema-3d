import type { ReactNode } from "react";
import { AdminNav } from "@/admin/nav";
import { requireAdmin } from "@/server/sessions";
import { getSite } from "@/server/site";

export default async function PanelLayout({ children }: { children: ReactNode }) {
  const [admin, { name, food }] = await Promise.all([
    requireAdmin("manager", "door"),
    getSite(),
  ]);
  return (
    <div className="flex min-h-dvh flex-col lg:flex-row">
      <AdminNav site={name.name} role={admin.role} food={food} />
      <main
        id="main"
        className="mx-auto w-full max-w-6xl min-w-0 flex-1 px-4 pt-7 pb-24 md:px-8 md:pt-10"
      >
        {children}
      </main>
    </div>
  );
}
