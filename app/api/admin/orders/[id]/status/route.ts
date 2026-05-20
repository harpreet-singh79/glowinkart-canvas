import { NextResponse } from "next/server";
import { requireAdmin } from "@/src/lib/auth/role-guard";
import { prisma } from "@/src/lib/db/prisma";

type Context = {
  params: Promise<{ id: string }>;
};

const ALLOWED_ORDER_STATUSES = [
  "PENDING",
  "PROCESSING",
  "IN_PRODUCTION",
  "SHIPPED",
  "DELIVERED",
] as const;

export async function PUT(request: Request, context: Context) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.message }, { status: auth.status });
  }

  try {
    const { id } = await context.params;
    const body = (await request.json()) as { status?: string; trackingNumber?: string | null };

    const status = ALLOWED_ORDER_STATUSES.find((item) => item === body.status?.toUpperCase());
    if (!status) {
      return NextResponse.json({ error: "Invalid order status." }, { status: 400 });
    }

    const trackingRaw = typeof body.trackingNumber === "string" ? body.trackingNumber.trim() : "";

    const item = await prisma.order.update({
      where: { id },
      data: {
        status: status as "PENDING" | "PROCESSING" | "IN_PRODUCTION" | "SHIPPED" | "DELIVERED",
        trackingNumber: trackingRaw || null,
      },
      select: {
        id: true,
        orderNumber: true,
        status: true,
        trackingNumber: true,
        updatedAt: true,
      },
    });

    return NextResponse.json({ item });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update order status.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
