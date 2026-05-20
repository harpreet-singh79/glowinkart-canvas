import { NextResponse } from "next/server";
import { requireAdmin } from "@/src/lib/auth/role-guard";
import { prisma } from "@/src/lib/db/prisma";

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.message }, { status: auth.status });
  }

  try {
    const [productCount, activeProductCount, orderCount, pendingOrderCount, paidPaymentsAggregate, recentOrders] =
      await Promise.all([
        prisma.product.count(),
        prisma.product.count({ where: { status: "ACTIVE" } }),
        prisma.order.count(),
        prisma.order.count({ where: { status: "PENDING" } }),
        prisma.payment.aggregate({
          _sum: { amount: true },
          where: { status: "PAID" },
        }),
        prisma.order.findMany({
          take: 5,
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

    return NextResponse.json({
      stats: {
        productCount,
        activeProductCount,
        orderCount,
        pendingOrderCount,
        paidRevenue: paidPaymentsAggregate._sum.amount ?? 0,
      },
      recentOrders,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to fetch dashboard stats.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}




