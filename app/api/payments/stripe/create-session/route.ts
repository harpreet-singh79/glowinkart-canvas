import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/src/lib/auth";
import { createStripeCheckoutSession } from "@/src/lib/payments/create-stripe-checkout";
import { enforceRateLimit } from "@/src/lib/security/rate-limit";

export async function POST(request: NextRequest) {
  const rate = enforceRateLimit(request, {
    key: "stripe-create-session",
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
    const body = (await request.json()) as {
      items: Array<{
        productId: string;
        variantId?: string;
        quantity: number;
        customizationPayload?: Record<string, unknown>;
        customDesignUrl?: string;
      }>;
      successUrl?: string;
      cancelUrl?: string;
      notes?: string;
    };

    const session = await auth();
    const origin = request.nextUrl.origin;

    const result = await createStripeCheckoutSession({
      items: body.items,
      successUrl: body.successUrl,
      cancelUrl: body.cancelUrl,
      notes: body.notes,
      userId: session?.user?.id,
      origin,
    });

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to create Stripe session.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
