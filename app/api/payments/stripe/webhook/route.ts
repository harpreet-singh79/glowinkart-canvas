import Stripe from "stripe";
import { NextResponse } from "next/server";
import { prisma } from "@/src/lib/db/prisma";
import { absoluteUrl } from "@/src/lib/seo";
import { stripe } from "@/src/lib/payments/stripe";
import { extractCustomerEmail, sendOrderConfirmationEmail } from "@/src/lib/notifications/email";

export const runtime = "nodejs";

async function clearPurchasedCart(cartId?: string) {
  if (!cartId) return;

  await prisma.$transaction([
    prisma.cartItem.deleteMany({ where: { cartId } }),
    prisma.cart.updateMany({ where: { id: cartId }, data: { couponCode: null } }),
  ]);
}

export async function POST(request: Request) {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!webhookSecret) {
    return NextResponse.json({ error: "Missing STRIPE_WEBHOOK_SECRET." }, { status: 500 });
  }

  const signature = request.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json({ error: "Missing stripe-signature header." }, { status: 400 });
  }

  const rawBody = await request.text();

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Invalid webhook signature.";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  try {
    if (event.type === "checkout.session.completed") {
      const session = event.data.object as Stripe.Checkout.Session;
      const orderId = session.metadata?.orderId;
      const paymentId = session.metadata?.paymentId;
      const cartId = session.metadata?.cartId;

      if (orderId && paymentId) {
        const existingPayment = await prisma.payment.findUnique({
          where: { id: paymentId },
          select: { status: true },
        });

        const isAlreadyPaid = existingPayment?.status === "PAID";

        await prisma.$transaction([
          prisma.payment.updateMany({
            where: { id: paymentId },
            data: {
              status: "PAID",
              providerPaymentId:
                typeof session.payment_intent === "string" ? session.payment_intent : undefined,
              rawPayload: {
                checkoutSessionId: session.id,
                eventType: event.type,
              },
            },
          }),
          prisma.order.updateMany({
            where: { id: orderId },
            data: { status: "PROCESSING" },
          }),
        ]);

        await clearPurchasedCart(cartId);

        if (!isAlreadyPaid) {
          const order = await prisma.order.findUnique({
            where: { id: orderId },
            select: {
              orderNumber: true,
              notes: true,
              user: { select: { email: true } },
            },
          });

          const email = order?.user?.email || extractCustomerEmail(order?.notes ?? null);
          if (order?.orderNumber && email) {
            const trackingUrl = absoluteUrl(
              `/track?orderId=${encodeURIComponent(order.orderNumber)}&email=${encodeURIComponent(email)}`,
            );
            try {
              await sendOrderConfirmationEmail({
                to: email,
                orderNumber: order.orderNumber,
                trackingUrl,
              });
            } catch (emailError) {
              console.error("Order confirmation email failed:", emailError);
            }
          }
        }
      }
    }

    if (event.type === "checkout.session.expired" || event.type === "checkout.session.async_payment_failed") {
      const session = event.data.object as Stripe.Checkout.Session;
      const orderId = session.metadata?.orderId;
      const paymentId = session.metadata?.paymentId;

      if (orderId && paymentId) {
        await prisma.$transaction([
          prisma.payment.updateMany({
            where: { id: paymentId },
            data: {
              status: "FAILED",
              rawPayload: {
                checkoutSessionId: session.id,
                eventType: event.type,
              },
            },
          }),
          prisma.order.updateMany({
            where: { id: orderId },
            data: { status: "PENDING" },
          }),
        ]);
      }
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Webhook processing failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
