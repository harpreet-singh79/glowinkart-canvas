import Link from "next/link";
import { prisma } from "@/src/lib/db/prisma";
import { CouponManager } from "@/src/components/admin/coupon-manager";

export default async function AdminCouponsPage() {
  const [products, coupons] = await Promise.all([
    prisma.product.findMany({
      where: { status: "ACTIVE" },
      orderBy: { title: "asc" },
      select: { id: true, title: true, slug: true },
    }),
    prisma.coupon.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        products: {
          include: {
            product: { select: { id: true, title: true, slug: true } },
          },
        },
      },
    }),
  ]);

  return (
    <main className="mx-auto w-full max-w-6xl px-6 py-12">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Coupons</h1>
          <p className="mt-1 text-zinc-600">Launch discount codes by product scope, schedule, and percent off.</p>
        </div>
        <Link href="/admin" className="rounded-md border border-zinc-300 px-3 py-2 text-sm">
          Back to Dashboard
        </Link>
      </div>

      <CouponManager
        initialCoupons={coupons.map((coupon) => ({
          id: coupon.id,
          code: coupon.code,
          title: coupon.title,
          discountPercent: Number(coupon.discountPercent),
          startsAt: coupon.startsAt?.toISOString() ?? null,
          endsAt: coupon.endsAt?.toISOString() ?? null,
          isActive: coupon.isActive,
          appliesToAll: coupon.appliesToAll,
          products: coupon.products.map((link) => ({
            productId: link.productId,
            title: link.product.title,
            slug: link.product.slug,
          })),
          createdAt: coupon.createdAt.toISOString(),
        }))}
        products={products}
      />
    </main>
  );
}
