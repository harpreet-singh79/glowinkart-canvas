import Link from "next/link";
import { prisma } from "@/src/lib/db/prisma";
import { formatMoney } from "@/src/lib/utils/money";

type OrderRow = {
  id: string;
  orderNumber: string;
  status: string;
  totalAmount: number;
  currency: string | null;
  createdAt: Date;
};

export default async function AdminDashboardPage() {
  const [products, categories, orders, recentOrders] = await Promise.all([
    prisma.product.count(),
    prisma.category.count(),
    prisma.order.count(),
    prisma.order.findMany({
      take: 8,
      orderBy: { createdAt: "desc" },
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
  const recentOrderRows = recentOrders as OrderRow[];

  return (
    <main className="mx-auto w-full max-w-6xl px-6 py-12">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-semibold">Admin Dashboard</h1>
          <p className="mt-2 text-zinc-600">Manage catalog, monitor orders, and track store performance.</p>
        </div>
        <div className="flex gap-2">
          <Link href="/admin/products" className="rounded-md border border-zinc-300 px-3 py-2 text-sm">
            Manage Products
          </Link>
          <Link href="/admin/categories" className="rounded-md border border-zinc-300 px-3 py-2 text-sm">
            Manage Categories
          </Link>
          <Link href="/admin/blogs" className="rounded-md border border-zinc-300 px-3 py-2 text-sm">
            Manage Blogs
          </Link>
          <Link href="/admin/orders" className="rounded-md border border-zinc-300 px-3 py-2 text-sm">
            View Orders
          </Link>
          <Link href="/admin/coupons" className="rounded-md border border-zinc-300 px-3 py-2 text-sm">
            Manage Coupons
          </Link>
          <Link href="/products" className="rounded-md bg-black px-3 py-2 text-sm text-white">
            View Store
          </Link>
        </div>
      </div>

      <section className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-zinc-200 p-4">
          <p className="text-sm text-zinc-500">Products</p>
          <p className="mt-2 text-3xl font-semibold">{products}</p>
        </div>
        <div className="rounded-xl border border-zinc-200 p-4">
          <p className="text-sm text-zinc-500">Categories</p>
          <p className="mt-2 text-3xl font-semibold">{categories}</p>
        </div>
        <div className="rounded-xl border border-zinc-200 p-4">
          <p className="text-sm text-zinc-500">Orders</p>
          <p className="mt-2 text-3xl font-semibold">{orders}</p>
        </div>
      </section>

      <section className="mt-8 rounded-xl border border-zinc-200">
        <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-3">
          <h2 className="font-semibold">Recent Orders</h2>
          <Link href="/admin/orders" className="rounded-md border border-zinc-300 px-3 py-1.5 text-xs font-medium">
            View All Orders
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-zinc-50 text-zinc-600">
              <tr>
                <th className="px-4 py-3">Order</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Amount</th>
                <th className="px-4 py-3">Created</th>
              </tr>
            </thead>
            <tbody>
              {recentOrderRows.length === 0 ? (
                <tr>
                  <td className="px-4 py-6 text-zinc-500" colSpan={4}>
                    No orders yet.
                  </td>
                </tr>
              ) : (
                recentOrderRows.map((order: OrderRow) => (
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
    </main>
  );
}
