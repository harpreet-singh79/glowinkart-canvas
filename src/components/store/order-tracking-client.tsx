"use client";

import { FormEvent, useMemo, useState } from "react";
import { CheckCircle2, Circle, Truck } from "lucide-react";
import { formatMoney } from "@/src/lib/utils/money";

type OrderStatus = "PENDING" | "PROCESSING" | "IN_PRODUCTION" | "SHIPPED" | "DELIVERED";

type TrackOrderItem = {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  totalAmount: string | number;
  currency: string;
  trackingNumber: string | null;
  createdAt: string;
};

const ORDER_STEPS: Array<{ key: OrderStatus; label: string; description: string }> = [
  { key: "PENDING", label: "Pending", description: "Order received" },
  { key: "PROCESSING", label: "Processing", description: "Payment confirmed and queued" },
  { key: "IN_PRODUCTION", label: "In Production", description: "Your item is being prepared" },
  { key: "SHIPPED", label: "Shipped", description: "Parcel is in transit" },
  { key: "DELIVERED", label: "Delivered", description: "Order completed" },
];

function getTrackingUrl(trackingNumber: string) {
  const value = trackingNumber.trim();
  if (!value) return null;
  if (value.startsWith("http://") || value.startsWith("https://")) {
    return value;
  }
  return `https://www.17track.net/en/track#nums=${encodeURIComponent(value)}`;
}

type Props = {
  defaultOrderId?: string;
  defaultEmail?: string;
};

export function OrderTrackingClient({ defaultOrderId = "", defaultEmail = "" }: Props) {
  const [orderId, setOrderId] = useState(defaultOrderId);
  const [email, setEmail] = useState(defaultEmail);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [item, setItem] = useState<TrackOrderItem | null>(null);

  const currentStep = useMemo(() => {
    if (!item) return -1;
    return ORDER_STEPS.findIndex((step) => step.key === item.status);
  }, [item]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    setItem(null);

    try {
      const trimmedOrderId = orderId.trim();
      const trimmedEmail = email.trim();

      if (!trimmedOrderId || !trimmedEmail) {
        setError("Order ID and email are required.");
        return;
      }

      const res = await fetch("/api/orders/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId: trimmedOrderId, email: trimmedEmail }),
      });
      const body = (await res.json().catch(() => ({}))) as { item?: TrackOrderItem; error?: string };
      if (!res.ok || !body.item) {
        setError(body.error ?? "Unable to find this order.");
        return;
      }
      setItem(body.item);
    } finally {
      setLoading(false);
    }
  }

  const trackingUrl = item?.trackingNumber ? getTrackingUrl(item.trackingNumber) : null;

  return (
    <div className="space-y-6">
      <form onSubmit={onSubmit} className="rounded-xl border border-zinc-200 p-4 sm:p-5">
        <h2 className="text-lg font-semibold">Track Your Order</h2>
        <p className="mt-1 text-sm text-zinc-500">Use your Order ID and account email.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-sm font-medium">Order ID</span>
            <input
              value={orderId}
              onChange={(event) => setOrderId(event.target.value)}
              placeholder="ORD-..."
              className="w-full rounded-md border border-zinc-300 px-3 py-2"
              required
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-medium">Email</span>
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-md border border-zinc-300 px-3 py-2"
              required
            />
          </label>
        </div>
        <button
          type="submit"
          disabled={loading}
          className="mt-4 rounded-md bg-black px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
        >
          {loading ? "Checking..." : "Track Order"}
        </button>
      </form>

      {error && (
        <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {item && (
        <section className="rounded-xl border border-zinc-200 p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 pb-4">
            <div>
              <p className="text-sm text-zinc-500">Order</p>
              <p className="text-lg font-semibold">{item.orderNumber}</p>
            </div>
            <div className="text-left sm:text-right">
              <p className="text-sm text-zinc-500">Final Amount (CAD)</p>
              <p className="text-lg font-semibold">{formatMoney(item.totalAmount, "CAD", "en-CA")}</p>
            </div>
          </div>

          <div className="mt-6">
            <h3 className="text-sm font-semibold text-zinc-600">Order Journey</h3>
            <ol className="mt-4 flex flex-col gap-4 md:flex-row md:items-start md:justify-between md:gap-0">
              {ORDER_STEPS.map((step, index) => {
                const done = index <= currentStep;
                const isCurrent = index === currentStep;
                return (
                  <li key={step.key} className="relative flex flex-1 items-start md:flex-col md:items-center">
                    {index < ORDER_STEPS.length - 1 && (
                      <>
                        <span className="absolute top-4 left-4 h-[calc(100%-1rem)] w-px bg-zinc-300 md:hidden" />
                        <span className="absolute top-4 left-1/2 hidden h-px w-full bg-zinc-300 md:block" />
                      </>
                    )}
                    <div className={`relative z-10 flex h-8 w-8 items-center justify-center rounded-full border ${done ? "border-lime-600 bg-lime-50 text-lime-700" : "border-zinc-300 bg-white text-zinc-400"}`}>
                      {done ? <CheckCircle2 className="h-4 w-4" /> : <Circle className="h-4 w-4" />}
                    </div>
                    <div className="ml-3 pt-0.5 md:mt-3 md:ml-0 md:text-center">
                      <p className={`text-sm font-semibold ${isCurrent ? "text-zinc-900" : "text-zinc-600"}`}>{step.label}</p>
                      <p className="text-xs text-zinc-500">{step.description}</p>
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>

          {item.trackingNumber && trackingUrl && (
            <div className="mt-6 rounded-lg border border-zinc-200 bg-zinc-50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Truck className="h-4 w-4 text-zinc-600" />
                  <p className="text-sm">
                    Tracking Number: <span className="font-semibold">{item.trackingNumber}</span>
                  </p>
                </div>
                <a
                  href={trackingUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm font-medium transition hover:bg-zinc-100"
                >
                  Open Carrier Tracking
                </a>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
