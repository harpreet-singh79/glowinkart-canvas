import Link from "next/link";
import { prisma } from "@/src/lib/db/prisma";

type PageProps = {
  searchParams: Promise<{ order?: string }>;
};

function extractCustomerEmail(notes: string | null) {
  if (!notes) return "";
  const parts = notes
    .split("\n")
    .flatMap((line) => line.split("|"))
    .map((item) => item.trim())
    .filter(Boolean);
  const token = parts.find((item) => {
    const lower = item.toLowerCase();
    return lower.startsWith("customer email:") || lower.startsWith("email:");
  });
  return token?.split(":").slice(1).join(":").trim() ?? "";
}

export default async function CheckoutSuccessPage({ searchParams }: PageProps) {
  const { order } = await searchParams;

  let orderNumber = "";
  let orderEmail = "";
  if (order) {
    const payment = await prisma.payment.findFirst({
      where: { providerOrderId: order },
      select: {
        order: {
          select: {
            orderNumber: true,
            notes: true,
            user: { select: { email: true } },
          },
        },
      },
    });
    orderNumber = payment?.order.orderNumber ?? "";
    orderEmail = payment?.order.user?.email ?? extractCustomerEmail(payment?.order.notes ?? null);
  }

  return (
    <main className="mx-auto w-full max-w-2xl px-6 py-16 text-center">
      <h1 className="text-3xl font-semibold">Payment Successful</h1>
      <p className="mt-3 text-zinc-600">Your order is confirmed and we have received your payment.</p>
      {orderNumber ? (
        <div className="mt-3 rounded-md border border-zinc-200 bg-zinc-50 px-4 py-3 text-sm">
          <p className="text-zinc-500">Order ID for Tracking</p>
          <p className="mt-1 text-base font-semibold">{orderNumber}</p>
        </div>
      ) : (
        order && <p className="mt-2 text-sm text-zinc-500">Checkout Session: {order}</p>
      )}
      <div className="mt-6 flex justify-center gap-3">
        <Link href="/products" className="rounded-md border border-zinc-300 px-4 py-2 text-sm">
          Continue Shopping
        </Link>
        {orderNumber && (
          <Link
            href={`/track?orderId=${encodeURIComponent(orderNumber)}${orderEmail ? `&email=${encodeURIComponent(orderEmail)}` : ""}`}
            className="rounded-md border border-zinc-300 px-4 py-2 text-sm"
          >
            Track Order
          </Link>
        )}
        <Link href="/cart" className="rounded-md bg-black px-4 py-2 text-sm text-white">
          View Cart
        </Link>
      </div>
    </main>
  );
}
