import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/src/lib/auth/role-guard";
import { prisma } from "@/src/lib/db/prisma";
import { normalizeCouponCode } from "@/src/lib/coupons";

type CouponPayload = {
  code?: string;
  title?: string;
  discountPercent?: number;
  startsAt?: string | null;
  endsAt?: string | null;
  isActive?: boolean;
  appliesToAll?: boolean;
  productIds?: string[];
};

function asDate(value: string | null | undefined) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export async function GET() {
  const admin = await requireAdmin();
  if (!admin.ok) {
    return NextResponse.json({ error: admin.message }, { status: admin.status });
  }

  const items = await prisma.coupon.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      products: {
        include: {
          product: { select: { id: true, title: true, slug: true } },
        },
      },
    },
  });

  return NextResponse.json({ items });
}

export async function POST(request: NextRequest) {
  const admin = await requireAdmin();
  if (!admin.ok) {
    return NextResponse.json({ error: admin.message }, { status: admin.status });
  }

  try {
    const body = (await request.json()) as CouponPayload;
    const code = normalizeCouponCode(body.code);
    const discountPercent = Number(body.discountPercent ?? 0);
    const startsAt = asDate(body.startsAt);
    const endsAt = asDate(body.endsAt);
    const appliesToAll = body.appliesToAll !== false;
    const productIds = Array.isArray(body.productIds)
      ? [...new Set(body.productIds.map((id) => String(id).trim()).filter(Boolean))]
      : [];

    if (!code) {
      return NextResponse.json({ error: "Coupon code is required." }, { status: 400 });
    }
    if (!Number.isFinite(discountPercent) || discountPercent <= 0 || discountPercent > 100) {
      return NextResponse.json({ error: "Discount percent must be between 0.01 and 100." }, { status: 400 });
    }
    if (startsAt && endsAt && startsAt > endsAt) {
      return NextResponse.json({ error: "Start date must be before end date." }, { status: 400 });
    }
    if (!appliesToAll && productIds.length === 0) {
      return NextResponse.json({ error: "Select at least one product for scoped coupon." }, { status: 400 });
    }

    const created = await prisma.coupon.create({
      data: {
        code,
        title: body.title?.trim() || null,
        discountPercent,
        startsAt,
        endsAt,
        isActive: body.isActive !== false,
        appliesToAll,
        products: !appliesToAll
          ? {
              create: productIds.map((productId) => ({ productId })),
            }
          : undefined,
      },
      include: {
        products: {
          include: {
            product: { select: { id: true, title: true, slug: true } },
          },
        },
      },
    });

    return NextResponse.json({ item: created }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to create coupon.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
