import { NextResponse } from "next/server";
import { CART_SESSION_COOKIE, resolveCartContext } from "@/src/lib/cart";
import { calculateCustomizationUnitPrice } from "@/src/lib/customization/pricing";
import { prisma } from "@/src/lib/db/prisma";

async function loadCart(cartId: string) {
  return prisma.cart.findUnique({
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
}

function setCartCookieIfNeeded(response: NextResponse, newSessionId?: string) {
  if (!newSessionId) return response;
  response.cookies.set(CART_SESSION_COOKIE, newSessionId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
  });
  return response;
}

export async function POST(request: Request) {
  try {
    const { cart, newSessionId } = await resolveCartContext();
    const body = (await request.json()) as {
      productId?: string;
      variantId?: string;
      quantity?: number;
      customizationPayload?: Record<string, unknown>;
      customDesignUrl?: string;
    };

    const productId = body.productId?.trim();
    const quantity = body.quantity ?? 1;
    if (!productId) {
      return NextResponse.json({ error: "productId is required." }, { status: 400 });
    }
    if (!Number.isInteger(quantity) || quantity <= 0) {
      return NextResponse.json({ error: "quantity must be a positive integer." }, { status: 400 });
    }

    const product = await prisma.product.findUnique({
      where: { id: productId },
      select: {
        id: true,
        basePrice: true,
        customizationType: true,
        customizationConfig: true,
      },
    });
    if (!product) {
      return NextResponse.json({ error: "Product not found." }, { status: 404 });
    }

    const isCustomProduct = product.customizationType !== "NONE";

    if (body.variantId && !isCustomProduct) {
      const variant = await prisma.productVariant.findUnique({ where: { id: body.variantId } });
      if (!variant || variant.productId !== productId) {
        return NextResponse.json({ error: "Invalid variant for product." }, { status: 400 });
      }
    }
    if (isCustomProduct && body.variantId) {
      return NextResponse.json({ error: "Custom products do not use variants." }, { status: 400 });
    }

    const customPayload =
      body.customizationPayload && typeof body.customizationPayload === "object"
        ? { ...body.customizationPayload }
        : undefined;
    if (isCustomProduct) {
      const unitPrice = calculateCustomizationUnitPrice({
        basePrice: Number(product.basePrice),
        customizationType: product.customizationType,
        customizationConfig: product.customizationConfig,
        customizationPayload: customPayload,
      });
      if (customPayload) {
        customPayload.calculatedUnitPrice = unitPrice;
      }
    }

    if (isCustomProduct) {
      await prisma.cartItem.create({
        data: {
          cartId: cart.id,
          productId,
          variantId: null,
          quantity: 1,
          customizationPayload: (customPayload as never) ?? undefined,
          customDesignUrl: body.customDesignUrl,
        },
      });

      const item = await loadCart(cart.id);
      const response = NextResponse.json({ item }, { status: 201 });
      return setCartCookieIfNeeded(response, newSessionId);
    }

    const existing = await prisma.cartItem.findFirst({
      where: {
        cartId: cart.id,
        productId,
        variantId: body.variantId ?? null,
      },
    });

    if (existing) {
      await prisma.cartItem.update({
        where: { id: existing.id },
        data: {
          quantity: existing.quantity + quantity,
          customizationPayload: (customPayload as never) ?? existing.customizationPayload ?? undefined,
          customDesignUrl: body.customDesignUrl ?? existing.customDesignUrl,
        },
      });
    } else {
      await prisma.cartItem.create({
        data: {
          cartId: cart.id,
          productId,
          variantId: body.variantId,
          quantity,
          customizationPayload: (customPayload as never) ?? undefined,
          customDesignUrl: body.customDesignUrl,
        },
      });
    }

    const item = await loadCart(cart.id);
    const response = NextResponse.json({ item }, { status: 201 });
    return setCartCookieIfNeeded(response, newSessionId);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to add item to cart.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function PATCH(request: Request) {
  try {
    const { cart, newSessionId } = await resolveCartContext();
    const body = (await request.json()) as { cartItemId?: string; quantity?: number };
    const cartItemId = body.cartItemId?.trim();
    const quantity = Number(body.quantity);

    if (!cartItemId || !Number.isInteger(quantity) || quantity < 1) {
      return NextResponse.json({ error: "cartItemId and quantity>=1 are required." }, { status: 400 });
    }

    const existing = await prisma.cartItem.findFirst({
      where: { id: cartItemId, cartId: cart.id },
    });
    if (!existing) {
      return NextResponse.json({ error: "Cart item not found." }, { status: 404 });
    }
    if (existing.variantId == null && existing.customizationPayload) {
      return NextResponse.json(
        { error: "Custom product quantity cannot be changed. Add a new customized item instead." },
        { status: 400 },
      );
    }

    await prisma.cartItem.update({
      where: { id: cartItemId },
      data: { quantity },
    });

    const item = await loadCart(cart.id);
    const response = NextResponse.json({ item });
    return setCartCookieIfNeeded(response, newSessionId);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update cart item.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { cart, newSessionId } = await resolveCartContext();
    const body = (await request.json()) as { cartItemId?: string };
    const cartItemId = body.cartItemId?.trim();

    if (!cartItemId) {
      return NextResponse.json({ error: "cartItemId is required." }, { status: 400 });
    }

    const existing = await prisma.cartItem.findFirst({
      where: { id: cartItemId, cartId: cart.id },
    });
    if (!existing) {
      return NextResponse.json({ error: "Cart item not found." }, { status: 404 });
    }

    await prisma.cartItem.delete({ where: { id: cartItemId } });

    const item = await loadCart(cart.id);
    const response = NextResponse.json({ item });
    return setCartCookieIfNeeded(response, newSessionId);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to remove cart item.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
