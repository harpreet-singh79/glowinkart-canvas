import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/src/lib/auth/role-guard";
import { prisma } from "@/src/lib/db/prisma";
import { normalizeCouponCode } from "@/src/lib/coupons";

type Context = {
  params: Promise<{ id: string }>;
};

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

export async function PATCH(request: NextRequest, context: Context) {
  const admin = await requireAdmin();
  if (!admin.ok) {
    return NextResponse.json({ error: admin.message }, { status: admin.status });
  }

  try {
    const { id } = await context.params;
    const body = (await request.json()) as CouponPayload;
    const code = body.code ? normalizeCouponCode(body.code) : undefined;
    const startsAt = body.startsAt === undefined ? undefined : asDate(body.startsAt);
    const endsAt = body.endsAt === undefined ? undefined : asDate(body.endsAt);
    const appliesToAll = body.appliesToAll;
    const productIds = Array.isArray(body.productIds)
      ? [...new Set(body.productIds.map((item) => String(item).trim()).filter(Boolean))]
      : undefined;

    if (code !== undefined && !code) {
      return NextResponse.json({ error: "Coupon code cannot be empty." }, { status: 400 });
    }
    if (
      body.discountPercent !== undefined &&
      (!Number.isFinite(body.discountPercent) || body.discountPercent <= 0 || body.discountPercent > 100)
    ) {
      return NextResponse.json({ error: "Discount percent must be between 0.01 and 100." }, { status: 400 });
    }
    if (
      startsAt !== undefined &&
      endsAt !== undefined &&
      startsAt &&
      endsAt &&
      startsAt > endsAt
    ) {
      return NextResponse.json({ error: "Start date must be before end date." }, { status: 400 });
    }
    if (appliesToAll === false && productIds && productIds.length === 0) {
      return NextResponse.json({ error: "Select at least one product for scoped coupon." }, { status: 400 });
    }

    const updated = await prisma.coupon.update({
      where: { id },
      data: {
        code,
        title: body.title === undefined ? undefined : body.title.trim() || null,
        discountPercent: body.discountPercent,
        startsAt,
        endsAt,
        isActive: body.isActive,
        appliesToAll,
        products:
          appliesToAll === undefined && productIds === undefined
            ? undefined
            : {
                deleteMany: {},
                create:
                  (appliesToAll === false || (appliesToAll === undefined && productIds && productIds.length > 0))
                    ? (productIds ?? []).map((productId) => ({ productId }))
                    : [],
              },
      },
      include: {
        products: {
          include: {
            product: { select: { id: true, title: true, slug: true } },
          },
        },
      },
    });

    return NextResponse.json({ item: updated });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update coupon.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(request: NextRequest, context: Context) {
  const admin = await requireAdmin();
  if (!admin.ok) {
    return NextResponse.json({ error: admin.message }, { status: admin.status });
  }
  try {
    const { id } = await context.params;
    await prisma.coupon.delete({ where: { id } });
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to delete coupon.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
