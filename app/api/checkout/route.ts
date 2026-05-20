import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/src/lib/auth";
import { resolveCartContext } from "@/src/lib/cart";
import { createStripeCheckoutSession } from "@/src/lib/payments/create-stripe-checkout";
import { enforceRateLimit } from "@/src/lib/security/rate-limit";

type CheckoutItemInput = {
  productId: string;
  variantId?: string;
  quantity: number;
  customizationPayload?: Record<string, unknown>;
  customDesignUrl?: string;
};

type AddressInput = {
  line1?: string;
  line2?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
};

type CustomerInput = AddressInput & {
  fullName?: string;
  email?: string;
  phone?: string;
};

type CheckoutBodyInput = {
  items: CheckoutItemInput[];
  successUrl?: string;
  cancelUrl?: string;
  notes?: string;
  customerDetails?: CustomerInput;
  shippingSameAsCustomer?: boolean;
  shippingDetails?: AddressInput;
  couponCode?: string;
};

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asTrimmedString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function validateCheckoutBody(body: unknown): CheckoutBodyInput {
  if (!isObject(body)) {
    throw new Error("Invalid request payload.");
  }

  const rawItems = body.items;
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    throw new Error("At least one cart item is required.");
  }

  const items: CheckoutItemInput[] = rawItems.map((item: unknown) => {
    if (!isObject(item)) {
      throw new Error("Invalid item in checkout payload.");
    }

    const productId = asTrimmedString(item.productId);
    const variantId = asTrimmedString(item.variantId) || undefined;
    const quantity = Number(item.quantity);

    if (!productId) {
      throw new Error("Each item must include productId.");
    }
    if (!Number.isInteger(quantity) || quantity <= 0) {
      throw new Error(`Invalid quantity for product ${productId}.`);
    }

    const customizationPayload =
      item.customizationPayload && isObject(item.customizationPayload)
        ? (item.customizationPayload as Record<string, unknown>)
        : undefined;

    const customDesignUrl = asTrimmedString(item.customDesignUrl) || undefined;

    return { productId, variantId, quantity, customizationPayload, customDesignUrl };
  });

  const customerDetails = isObject(body.customerDetails) ? (body.customerDetails as CustomerInput) : undefined;
  const shippingDetails = isObject(body.shippingDetails) ? (body.shippingDetails as AddressInput) : undefined;

  return {
    items,
    successUrl: asTrimmedString(body.successUrl) || undefined,
    cancelUrl: asTrimmedString(body.cancelUrl) || undefined,
    notes: asTrimmedString(body.notes) || undefined,
    customerDetails,
    shippingSameAsCustomer: body.shippingSameAsCustomer !== false,
    shippingDetails,
    couponCode: asTrimmedString(body.couponCode) || undefined,
  };
}

export async function POST(request: NextRequest) {
  const rate = enforceRateLimit(request, {
    key: "checkout-create",
    limit: 20,
    windowMs: 10 * 60 * 1000,
  });
  if (rate.limited) {
    return NextResponse.json(
      { error: "Too many checkout attempts. Please try again later." },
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

  try {
    const body = validateCheckoutBody(await request.json());

    const session = await auth();
    const { cart } = await resolveCartContext();
    const origin = request.nextUrl.origin;

    const result = await createStripeCheckoutSession({
      items: body.items,
      successUrl: body.successUrl,
      cancelUrl: body.cancelUrl,
      notes: body.notes,
      customerDetails: body.customerDetails,
      shippingSameAsCustomer: body.shippingSameAsCustomer,
      shippingDetails: body.shippingDetails,
      couponCode: body.couponCode,
      cartId: cart.id,
      userId: session?.user?.id,
      origin,
    });

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to create checkout.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
