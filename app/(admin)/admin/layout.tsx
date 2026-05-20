import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/src/lib/auth/role-guard";

export const metadata: Metadata = {
  title: "Admin",
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();
  if (!admin.ok) {
    redirect("/auth/login?next=/admin");
  }

  return <>{children}</>;
}
