import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/src/lib/auth";
import { prisma } from "@/src/lib/db/prisma";
import { formatMoney } from "@/src/lib/utils/money";
import { TwoFactorCard } from "@/src/components/account/two-factor-card";

type OrderRow = {
  id: string;
  orderNumber: string;
  status: string;
  totalAmount: number;
  currency: string | null;
  createdAt: Date;
};

export const metadata: Metadata = {
  title: "Dashboard",
  robots: { index: false, follow: false },
};

export default async function UserDashboardPage() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/auth/login?next=/dashboard");
  }

  const [user, orders] = await Promise.all([
    prisma.user.findUnique({
      where: { id: session.user.id },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        twoFactorEnabled: true,
      },
    }),
    prisma.order.findMany({
      where: {
        OR: [
          { userId: session.user.id },
          {
            AND: [
              { userId: null },
              { notes: { contains: `Customer Email: ${session.user.email}`, mode: "insensitive" } },
            ],
          },
        ],
      },
      orderBy: { createdAt: "desc" },
      take: 10,
      select: {
        id: true,
        orderNumber: true,
        status: true,
        totalAmount: true,
        currency: true,
        createdAt: true,
      },
    }),
  ]);
  const recentOrders = orders as OrderRow[];

  if (!user) {
    redirect("/auth/login?next=/dashboard");
  }

  return (
    <main className="mx-auto w-full max-w-6xl px-6 py-12">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-semibold">My Dashboard</h1>
          <p className="mt-2 text-zinc-600">Manage your profile, security, and order history.</p>
        </div>
        {user.role === "ADMIN" && (
          <Link href="/admin" className="rounded-md border border-zinc-300 px-3 py-2 text-sm">
            Go to Admin
          </Link>
        )}
      </div>

      <section className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-zinc-200 p-4">
          <p className="text-sm text-zinc-500">Name</p>
          <p className="mt-2 font-semibold">{user.fullName || "Not set"}</p>
        </div>
        <div className="rounded-xl border border-zinc-200 p-4">
          <p className="text-sm text-zinc-500">Email</p>
          <p className="mt-2 font-semibold">{user.email}</p>
        </div>
        <div className="rounded-xl border border-zinc-200 p-4">
          <p className="text-sm text-zinc-500">Role</p>
          <p className="mt-2 font-semibold">{user.role}</p>
        </div>
      </section>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_360px]">
        <section className="rounded-xl border border-zinc-200">
          <div className="border-b border-zinc-200 px-4 py-3">
            <h2 className="font-semibold">Recent Orders</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-zinc-50 text-zinc-600">
                <tr>
                  <th className="px-4 py-3">Order</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Total</th>
                  <th className="px-4 py-3">Date</th>
                </tr>
              </thead>
              <tbody>
                {recentOrders.length === 0 ? (
                  <tr>
                    <td className="px-4 py-5 text-zinc-500" colSpan={4}>
                      No orders yet.
                    </td>
                  </tr>
                ) : (
                  recentOrders.map((order: OrderRow) => (
                    <tr key={order.id} className="border-t border-zinc-100">
                      <td className="px-4 py-3 font-medium">{order.orderNumber}</td>
                      <td className="px-4 py-3">{order.status}</td>
                      <td className="px-4 py-3">{formatMoney(order.totalAmount, order.currency || "CAD", "en-CA")}</td>
                      <td className="px-4 py-3 text-zinc-500">{new Date(order.createdAt).toLocaleString("en-CA")}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        <TwoFactorCard enabled={user.twoFactorEnabled} />
      </div>
    </main>
  );
}
