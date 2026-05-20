import { NextResponse } from "next/server";
import { auth } from "@/src/lib/auth";
import { prisma } from "@/src/lib/db/prisma";
import { extractCustomerEmail } from "@/src/lib/notifications/email";
import { enforceRateLimit } from "@/src/lib/security/rate-limit";

function normalizeEmail(value: string) {
  return value.trim().toLowerCase();
}

export async function POST(request: Request) {
  const rate = enforceRateLimit(request, {
    key: "orders-track",
    limit: 20,
    windowMs: 10 * 60 * 1000,
  });
  if (rate.limited) {
    return NextResponse.json(
      { error: "Too many tracking attempts. Please try again later." },
      {
        status: 429,
        headers: {
          "Retry-After": String(rate.retryAfterSeconds),
          "X-RateLimit-Limit": String(rate.limit),
          "X-RateLimit-Remaining": String(rate.remaining),
        },
      },
    );
  }

  const session = await auth();

  try {
    const body = (await request.json()) as { orderId?: string; email?: string };
    const orderId = String(body.orderId ?? "").trim();
    const email = normalizeEmail(String(body.email ?? "").trim());

    if (!orderId) {
      return NextResponse.json({ error: "Order ID is required." }, { status: 400 });
    }
    if (!email && !session?.user?.id) {
      return NextResponse.json({ error: "Email is required." }, { status: 400 });
    }

    const item = await prisma.order.findFirst({
      where: {
        OR: [
          { id: orderId },
          { orderNumber: orderId },
          { orderNumber: { equals: orderId, mode: "insensitive" } },
        ],
      },
      select: {
        id: true,
        orderNumber: true,
        status: true,
        totalAmount: true,
        currency: true,
        trackingNumber: true,
        createdAt: true,
        userId: true,
        user: {
          select: {
            email: true,
          },
        },
        notes: true,
      },
    });

    if (!item) {
      return NextResponse.json({ error: "Order not found for the provided details." }, { status: 404 });
    }

    const isAdmin = session?.user?.role === "ADMIN";
    const isOwner = Boolean(session?.user?.id && item.userId === session.user.id);
    const orderEmail = normalizeEmail(item.user?.email ?? extractCustomerEmail(item.notes ?? ""));

    const emailMatches = Boolean(orderEmail && email && orderEmail === email);
    const sessionEmail = normalizeEmail(session?.user?.email ?? "");
    const sessionEmailMatchesOrder = Boolean(orderEmail && sessionEmail && orderEmail === sessionEmail);

    if (!isAdmin && !isOwner) {
      if (!emailMatches && !sessionEmailMatchesOrder) {
        return NextResponse.json({ error: "Order not found for the provided details." }, { status: 404 });
      }
    }

    return NextResponse.json({
      item: {
        id: item.id,
        orderNumber: item.orderNumber,
        status: item.status,
        totalAmount: item.totalAmount,
        currency: item.currency,
        trackingNumber: item.trackingNumber,
        createdAt: item.createdAt,
      },
    }, {
      headers: {
        "Cache-Control": "private, max-age=30, s-maxage=60", // Cache for authenticated users
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to track order.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
