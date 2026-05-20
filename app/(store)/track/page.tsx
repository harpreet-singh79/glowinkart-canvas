import type { Metadata } from "next";
import { auth } from "@/src/lib/auth";
import { OrderTrackingClient } from "@/src/components/store/order-tracking-client";

export const metadata: Metadata = {
  title: "Track Order",
  robots: { index: false, follow: false },
};

type PageProps = {
  searchParams: Promise<{
    orderId?: string;
    email?: string;
  }>;
};

export default async function TrackOrderPage({ searchParams }: PageProps) {
  const session = await auth();

  const params = await searchParams;

  return (
    <main className="mx-auto w-full max-w-5xl px-6 py-12">
      <h1 className="text-3xl font-semibold">Order Tracking</h1>
      <p className="mt-2 text-zinc-500">Track status from placement to doorstep delivery.</p>

      <div className="mt-6">
        <OrderTrackingClient defaultOrderId={params.orderId ?? ""} defaultEmail={params.email ?? session?.user?.email ?? ""} />
      </div>
    </main>
  );
}
