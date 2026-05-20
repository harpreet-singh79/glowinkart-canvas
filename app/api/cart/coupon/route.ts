import { NextRequest, NextResponse } from "next/server";
import { CART_SESSION_COOKIE, resolveCartContext } from "@/src/lib/cart";
import { normalizeCouponCode } from "@/src/lib/coupons";
import { calculateCartSummary } from "@/src/lib/cart-pricing";
import { prisma } from "@/src/lib/db/prisma";

async function loadCartWithSummary(cartId: string) {
  const item = await prisma.cart.findUnique({
    where: { id: cartId },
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

  if (!item) return null;
  const couponCode = normalizeCouponCode(item.couponCode);
  const coupon = couponCode
    ? await prisma.coupon.findUnique({
        where: { code: couponCode },
        include: { products: { select: { productId: true } } },
      })
    : null;
  const summary = calculateCartSummary(item.items, coupon);

  return {
    ...item,
    couponCode: summary.appliedCoupon ? summary.appliedCoupon.code : null,
    summary,
  };
}

function attachCookie(response: NextResponse, newSessionId?: string) {
  if (!newSessionId) return response;
  response.cookies.set(CART_SESSION_COOKIE, newSessionId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
  });
  return response;
}

export async function POST(request: NextRequest) {
  try {
    const { cart, newSessionId } = await resolveCartContext();
    const body = (await request.json()) as { code?: string };
    const code = normalizeCouponCode(body.code);
    if (!code) {
      return NextResponse.json({ error: "Coupon code is required." }, { status: 400 });
    }

    const coupon = await prisma.coupon.findUnique({
      where: { code },
      include: { products: { select: { productId: true } } },
    });
    if (!coupon) {
      return NextResponse.json({ error: "Invalid coupon code." }, { status: 404 });
    }

    const cartWithItems = await prisma.cart.findUnique({
      where: { id: cart.id },
      include: {
        items: {
          include: {
            product: { select: { basePrice: true } },
            variant: { select: { price: true } },
          },
        },
      },
    });
    if (!cartWithItems || cartWithItems.items.length === 0) {
      return NextResponse.json({ error: "Your cart is empty." }, { status: 400 });
    }

    const summary = calculateCartSummary(cartWithItems.items, coupon);
    if (!summary.appliedCoupon) {
      return NextResponse.json(
        { error: "This coupon is inactive, expired, or not applicable to items in your cart." },
        { status: 400 },
      );
    }

    await prisma.cart.update({
      where: { id: cart.id },
      data: { couponCode: code },
    });

    const item = await loadCartWithSummary(cart.id);
    const response = NextResponse.json({ item });
    return attachCookie(response, newSessionId);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to apply coupon.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE() {
  try {
    const { cart, newSessionId } = await resolveCartContext();
    await prisma.cart.update({
      where: { id: cart.id },
      data: { couponCode: null },
    });

    const item = await loadCartWithSummary(cart.id);
    const response = NextResponse.json({ item });
    return attachCookie(response, newSessionId);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to remove coupon.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
