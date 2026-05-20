"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

const ALLOWED_ORDER_STATUSES = [
  "PENDING",
  "PROCESSING",
  "IN_PRODUCTION",
  "SHIPPED",
  "DELIVERED",
] as const;

type Props = {
  orderId: string;
  currentStatus: string;
  currentTrackingNumber?: string | null;
};

export function OrderStatusControl({ orderId, currentStatus, currentTrackingNumber }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [status, setStatus] = useState(currentStatus);
  const [trackingNumber, setTrackingNumber] = useState(currentTrackingNumber ?? "");

  const availableStatuses = ALLOWED_ORDER_STATUSES.includes(currentStatus as (typeof ALLOWED_ORDER_STATUSES)[number])
    ? [...ALLOWED_ORDER_STATUSES]
    : [currentStatus, ...ALLOWED_ORDER_STATUSES];

  async function updateStatus() {
    startTransition(async () => {
      const response = await fetch(`/api/admin/orders/${orderId}/status`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, trackingNumber: trackingNumber.trim() || null }),
      });

      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        alert(body.error ?? "Failed to update order status.");
        return;
      }

      router.refresh();
    });
  }

  return (
    <div className="flex min-w-[260px] items-center gap-2">
      <select
        className="rounded-md border border-zinc-300 bg-transparent px-2 py-1 text-xs"
        value={status}
        onChange={(event) => setStatus(event.target.value)}
        disabled={pending}
      >
        {availableStatuses.map((value) => (
          <option key={value} value={value}>
            {value}
          </option>
        ))}
      </select>
      <input
        className="w-28 rounded-md border border-zinc-300 bg-transparent px-2 py-1 text-xs"
        placeholder="Tracking #"
        value={trackingNumber}
        onChange={(event) => setTrackingNumber(event.target.value)}
        disabled={pending}
      />
      <button
        type="button"
        className="rounded-md border border-zinc-300 px-2 py-1 text-xs font-medium disabled:opacity-60"
        onClick={updateStatus}
        disabled={pending}
      >
        {pending ? "Saving..." : "Update"}
      </button>
    </div>
  );
}
