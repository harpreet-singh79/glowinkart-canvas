"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { formatMoney } from "@/src/lib/utils/money";

type CartApiItem = {
  id: string;
  quantity: number;
  customizationPayload: Record<string, unknown> | null;
  customDesignUrl: string | null;
  product: {
    id: string;
    title: string;
    slug: string;
    basePrice: string | number;
    images: Array<{ url: string }>;
  };
  variant: null | {
    id: string;
    title: string;
    price: string | number;
  };
};

type CartApiResponse = {
  item: {
    id: string;
    couponCode: string | null;
    summary: {
      subtotal: number;
      discountAmount: number;
      total: number;
      appliedCoupon: null | {
        code: string;
        discountPercent: number;
        discountAmount: number;
      };
    };
    items: CartApiItem[];
  } | null;
};

type CartSummary = NonNullable<CartApiResponse["item"]>["summary"];

function unitPrice(item: CartApiItem) {
  const customPrice = Number(item.customizationPayload?.calculatedUnitPrice);
  if (Number.isFinite(customPrice) && customPrice > 0) {
    return customPrice;
  }
  return Number(item.variant?.price ?? item.product.basePrice ?? 0);
}

function formatCustomization(payload: Record<string, unknown> | null) {
  if (!payload) return [];

  const labelMap: Record<string, string> = {
    shape: "Shape",
    size: "Size",
    frameOption: "Frame",
    instructions: "Instructions",
    uploadedImageName: "Uploaded File",
    text: "Neon Text",
    font: "Font",
    color: "Color",
    sizeInch: "Size",
    backboardShape: "Backboard",
  };

  return Object.entries(payload)
    .filter(([key, value]) => key !== "calculatedUnitPrice" && value !== null && value !== undefined && String(value).trim() !== "")
    .map(([key, value]) => ({
      label: labelMap[key] ?? key,
      value: String(value),
    }));
}

export function CartClient() {
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<CartApiItem[]>([]);
  const [summary, setSummary] = useState<CartSummary | null>(null);
  const [couponCode, setCouponCode] = useState("");
  const [couponError, setCouponError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  async function loadCart() {
    setLoading(true);
    const res = await fetch("/api/cart", { cache: "no-store" });
    const body = (await res.json()) as CartApiResponse;
    setItems(body.item?.items ?? []);
    setSummary(body.item?.summary ?? null);
    setCouponCode(body.item?.couponCode ?? "");
    setLoading(false);
  }

  useEffect(() => {
    const handle = window.setTimeout(() => {
      void loadCart();
    }, 0);
    return () => window.clearTimeout(handle);
  }, []);

  const subtotal = useMemo(
    () => items.reduce((sum, item) => sum + unitPrice(item) * item.quantity, 0),
    [items],
  );
  const total = summary?.total ?? subtotal;

  async function updateQuantity(cartItemId: string, quantity: number) {
    startTransition(async () => {
      const res = await fetch("/api/cart/items", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cartItemId, quantity }),
      });
      if (!res.ok) return;
      await loadCart();
    });
  }

  async function removeItem(cartItemId: string) {
    startTransition(async () => {
      const res = await fetch("/api/cart/items", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cartItemId }),
      });
      if (!res.ok) return;
      await loadCart();
    });
  }

  async function applyCoupon() {
    setCouponError(null);
    startTransition(async () => {
      const response = await fetch("/api/cart/coupon", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: couponCode }),
      });
      const body = (await response.json().catch(() => ({}))) as CartApiResponse & { error?: string };
      if (!response.ok) {
        setCouponError(body.error ?? "Failed to apply coupon.");
        return;
      }
      setItems(body.item?.items ?? []);
      setSummary(body.item?.summary ?? null);
      setCouponCode(body.item?.couponCode ?? couponCode);
    });
  }

  async function removeCoupon() {
    setCouponError(null);
    startTransition(async () => {
      const response = await fetch("/api/cart/coupon", { method: "DELETE" });
      const body = (await response.json().catch(() => ({}))) as CartApiResponse & { error?: string };
      if (!response.ok) {
        setCouponError(body.error ?? "Failed to remove coupon.");
        return;
      }
      setItems(body.item?.items ?? []);
      setSummary(body.item?.summary ?? null);
      setCouponCode("");
    });
  }

  if (loading) return <p className="text-zinc-600">Loading cart...</p>;

  if (items.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-zinc-300 p-8 text-center">
        <p className="text-zinc-600">Your cart is empty.</p>
        <Link className="mt-4 inline-block rounded-md bg-black px-4 py-2 text-sm text-white" href="/products">
          Browse Products
        </Link>
      </div>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="space-y-4">
        {items.map((item) => {
          const customEntries = formatCustomization(item.customizationPayload);
          const isCustomItem = item.variant == null && customEntries.length > 0;
          return (
            <div key={item.id} className="rounded-lg border border-zinc-200 p-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <Link href={`/products/${item.product.slug}`} className="text-base font-semibold hover:underline">
                  {item.product.title}
                </Link>
                {item.variant && <p className="mt-1 text-sm text-zinc-600">Variant: {item.variant.title}</p>}
                <p className="mt-1 text-sm text-zinc-600">Unit: {formatMoney(unitPrice(item), "CAD", "en-CA")}</p>
                {customEntries.length > 0 && (
                  <div className="mt-2 space-y-1 text-xs text-zinc-600">
                    {customEntries.map((entry) => (
                      <p key={`${item.id}-${entry.label}`}>
                        <span className="font-medium text-zinc-700">{entry.label}:</span> {entry.value}
                      </p>
                    ))}
                  </div>
                )}
                {item.customDesignUrl && (
                  <a
                    href={item.customDesignUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-2 inline-block text-xs font-medium text-zinc-700 underline"
                  >
                    View uploaded design
                  </a>
                )}
              </div>
              <button
                type="button"
                onClick={() => removeItem(item.id)}
                disabled={pending}
                className="text-sm text-red-600 hover:underline disabled:opacity-50"
              >
                Remove
              </button>
            </div>
            <div className="mt-3 flex items-center gap-3">
              {!isCustomItem && (
                <>
                  <button
                    type="button"
                    onClick={() => updateQuantity(item.id, Math.max(1, item.quantity - 1))}
                    className="h-8 w-8 rounded border border-zinc-300"
                    disabled={pending}
                  >
                    -
                  </button>
                  <span className="min-w-8 text-center">{item.quantity}</span>
                  <button
                    type="button"
                    onClick={() => updateQuantity(item.id, item.quantity + 1)}
                    className="h-8 w-8 rounded border border-zinc-300"
                    disabled={pending}
                  >
                    +
                  </button>
                </>
              )}
              {isCustomItem && <span className="text-xs text-zinc-600">Custom item quantity is fixed at 1.</span>}
              <span className="ml-auto text-sm font-medium">
                {formatMoney(unitPrice(item) * item.quantity, "CAD", "en-CA")}
              </span>
            </div>
            </div>
          );
        })}
      </div>

      <aside className="h-fit rounded-lg border border-zinc-200 p-4">
        <h2 className="text-lg font-semibold">Summary</h2>
        <div className="mt-3 flex items-center justify-between text-sm">
          <span>Subtotal</span>
          <span>{formatMoney(summary?.subtotal ?? subtotal, "CAD", "en-CA")}</span>
        </div>
        {summary?.appliedCoupon && (
          <div className="mt-2 flex items-center justify-between text-sm text-emerald-700">
            <span>
              Coupon ({summary.appliedCoupon.code} - {summary.appliedCoupon.discountPercent}%)
            </span>
            <span>-{formatMoney(summary.appliedCoupon.discountAmount, "CAD", "en-CA")}</span>
          </div>
        )}
        <div className="mt-2 flex items-center justify-between text-sm font-semibold">
          <span>Total</span>
          <span>{formatMoney(total, "CAD", "en-CA")}</span>
        </div>
        <div className="mt-3 rounded-md border border-zinc-200 p-3">
          <label className="block text-xs font-medium text-zinc-600">Coupon Code</label>
          <div className="mt-2 flex gap-2">
            <input
              className="w-full rounded-md border border-zinc-300 px-3 py-2 text-sm uppercase"
              value={couponCode}
              onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
              placeholder="SAVE20"
            />
            <button
              type="button"
              onClick={applyCoupon}
              disabled={pending || couponCode.trim().length === 0}
              className="rounded-md border border-zinc-300 px-3 py-2 text-xs font-medium disabled:opacity-60"
            >
              Apply
            </button>
          </div>
          {summary?.appliedCoupon && (
            <button
              type="button"
              onClick={removeCoupon}
              disabled={pending}
              className="mt-2 text-xs font-medium text-zinc-700 underline disabled:opacity-60"
            >
              Remove coupon
            </button>
          )}
          {couponError && <p className="mt-2 text-xs text-rose-600">{couponError}</p>}
        </div>
        <p className="mt-2 text-xs text-zinc-500">Taxes and shipping are calculated in checkout.</p>
        <Link
          href="/checkout"
          className="mt-4 inline-flex w-full items-center justify-center rounded-md bg-black px-4 py-2 text-sm font-medium text-white"
        >
          Continue to Checkout
        </Link>
      </aside>
    </div>
  );
}
