import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Toast } from "@/admin/form";

export const metadata: Metadata = {
  title: { default: "Admin panel", template: "%s | Admin panel" },
  robots: { index: false, follow: false },
};

// Everything here depends on who is signed in.
export const dynamic = "force-dynamic";

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      <Toast />
    </>
  );
}
