import { NextResponse } from "next/server";
import { requireAdmin } from "@/src/lib/auth/role-guard";
import { prisma } from "@/src/lib/db/prisma";

const ALLOWED_ORDER_STATUSES = [
  "PENDING",
  "PROCESSING",
  "IN_PRODUCTION",
  "SHIPPED",
  "DELIVERED",
] as const;

export async function GET(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.message }, { status: auth.status });
  }

  try {
    const url = new URL(request.url);
    const statusParam = url.searchParams.get("status")?.toUpperCase();
    const q = url.searchParams.get("q")?.trim();

    const status = ALLOWED_ORDER_STATUSES.find((item) => item === statusParam);

    const items = await prisma.order.findMany({
      where: {
        ...(status ? { status: status as "PENDING" | "PROCESSING" | "IN_PRODUCTION" | "SHIPPED" | "DELIVERED" } : {}),
        ...(q
          ? {
              OR: [
                { orderNumber: { contains: q, mode: "insensitive" } },
                { user: { email: { contains: q, mode: "insensitive" } } },
              ],
            }
          : {}),
      },
      orderBy: { createdAt: "desc" },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            fullName: true,
          },
        },
        payments: {
          select: {
            id: true,
            provider: true,
            status: true,
            amount: true,
            currency: true,
            createdAt: true,
          },
          orderBy: { createdAt: "desc" },
          take: 1,
        },
      },
    });

    return NextResponse.json({ items });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to fetch orders.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}




