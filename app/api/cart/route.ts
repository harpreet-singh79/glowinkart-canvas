import { NextResponse } from "next/server";
import { CART_SESSION_COOKIE, resolveCartContext } from "@/src/lib/cart";
import { normalizeCouponCode } from "@/src/lib/coupons";
import { calculateCartSummary } from "@/src/lib/cart-pricing";
import { prisma } from "@/src/lib/db/prisma";

export async function GET() {
  try {
    const { cart, newSessionId } = await resolveCartContext();
    const item = await prisma.cart.findUnique({
      where: { id: cart.id },
      include: {
        items: {
          orderBy: { createdAt: "asc" },
          include: {
            product: {
              select: {
                id: true,
                title: true,
                slug: true,
                basePrice: true,
                images: {
                  orderBy: { sortOrder: "asc" },
                  take: 1,
                },
              },
            },
            variant: {
              select: {
                id: true,
                title: true,
                price: true,
              },
            },
          },
        },
      },
    });

    const couponCode = normalizeCouponCode(item?.couponCode);
    const coupon = couponCode
      ? await prisma.coupon.findUnique({
          where: { code: couponCode },
          include: { products: { select: { productId: true } } },
        })
      : null;
    const summary = calculateCartSummary(item?.items ?? [], coupon);

    const payload = item
      ? {
          ...item,
          couponCode: summary.appliedCoupon ? summary.appliedCoupon.code : null,
          summary,
        }
      : null;

    const response = NextResponse.json({ item: payload });
    if (newSessionId) {
      response.cookies.set(CART_SESSION_COOKIE, newSessionId, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
      });
    }

    return response;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to fetch cart.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
