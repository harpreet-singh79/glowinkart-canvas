"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { formatMoney } from "@/src/lib/utils/money";

type CartItem = {
  id: string;
  quantity: number;
  productId: string;
  variantId: string | null;
  customizationPayload: Record<string, unknown> | null;
  customDesignUrl: string | null;
  product: {
    title: string;
    slug: string;
    basePrice: string | number;
  };
  variant: {
    title: string;
    price: string | number;
  } | null;
};

type CartResponse = {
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
    items: CartItem[];
  } | null;
};

type CustomerDetails = {
  fullName: string;
  email: string;
  phone: string;
  line1: string;
  line2: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
};

type AddressDetails = {
  line1: string;
  line2: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
};

const DEFAULT_CUSTOMER_DETAILS: CustomerDetails = {
  fullName: "",
  email: "",
  phone: "",
  line1: "",
  line2: "",
  city: "",
  state: "",
  postalCode: "",
  country: "Canada",
};

const DEFAULT_SHIPPING_DETAILS: AddressDetails = {
  line1: "",
  line2: "",
  city: "",
  state: "",
  postalCode: "",
  country: "Canada",
};

function itemUnitPrice(item: CartItem) {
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

export function CheckoutClient() {
  const [loading, setLoading] = useState(true);
  const [pending, startTransition] = useTransition();
  const [items, setItems] = useState<CartItem[]>([]);
  const [cartSummary, setCartSummary] = useState<NonNullable<CartResponse["item"]>["summary"] | null>(null);
  const [couponCode, setCouponCode] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const [customerDetails, setCustomerDetails] = useState<CustomerDetails>(DEFAULT_CUSTOMER_DETAILS);
  const [shippingSameAsCustomer, setShippingSameAsCustomer] = useState(true);
  const [shippingDetails, setShippingDetails] = useState<AddressDetails>(DEFAULT_SHIPPING_DETAILS);

  async function loadCart() {
    setLoading(true);
    const res = await fetch("/api/cart", { cache: "no-store" });
    const body = (await res.json()) as CartResponse;
    setItems(body.item?.items ?? []);
    setCartSummary(body.item?.summary ?? null);
    setCouponCode(body.item?.couponCode ?? null);
    setLoading(false);
  }

  useEffect(() => {
    const handle = window.setTimeout(() => {
      void loadCart();
    }, 0);
    return () => window.clearTimeout(handle);
  }, []);

  const subtotal = useMemo(
    () => items.reduce((sum, item) => sum + itemUnitPrice(item) * item.quantity, 0),
    [items],
  );
  const isCustomerDetailsValid = useMemo(() => {
    return (
      customerDetails.fullName.trim().length > 1 &&
      customerDetails.email.trim().length > 3 &&
      customerDetails.phone.trim().length > 5 &&
      customerDetails.line1.trim().length > 3 &&
      customerDetails.city.trim().length > 1 &&
      customerDetails.state.trim().length > 1 &&
      customerDetails.postalCode.trim().length > 2 &&
      customerDetails.country.trim().length > 1
    );
  }, [customerDetails]);
  const isShippingDetailsValid = useMemo(() => {
    if (shippingSameAsCustomer) return true;
    return (
      shippingDetails.line1.trim().length > 3 &&
      shippingDetails.city.trim().length > 1 &&
      shippingDetails.state.trim().length > 1 &&
      shippingDetails.postalCode.trim().length > 2 &&
      shippingDetails.country.trim().length > 1
    );
  }, [shippingDetails, shippingSameAsCustomer]);
  const isCheckoutValid = isCustomerDetailsValid && isShippingDetailsValid;

  async function startCheckout() {
    startTransition(async () => {
      const checkoutItems = items.map((item) => ({
        productId: item.productId,
        variantId: item.variantId ?? undefined,
        quantity: item.quantity,
        customizationPayload: item.customizationPayload ?? undefined,
        customDesignUrl: item.customDesignUrl ?? undefined,
      }));

      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: checkoutItems,
          notes,
          customerDetails,
          shippingSameAsCustomer,
          shippingDetails: shippingSameAsCustomer ? undefined : shippingDetails,
          couponCode: couponCode ?? undefined,
        }),
      });

      const body = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!res.ok || !body.url) {
        alert(body.error ?? "Failed to start checkout.");
        return;
      }

      window.location.href = body.url;
    });
  }

  if (loading) return <p className="text-zinc-600">Loading checkout...</p>;

  if (items.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-zinc-300 p-8 text-center">
        <p className="text-zinc-600">No items in cart.</p>
        <Link className="mt-4 inline-block rounded-md bg-black px-4 py-2 text-sm text-white" href="/products">
          Go to Products
        </Link>
      </div>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="space-y-4">
        <div className="rounded-lg border border-zinc-200 p-4">
          <h2 className="text-xl font-semibold">Customer Details</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-sm font-medium">Full Name *</span>
              <input
                className="w-full rounded-md border border-zinc-300 px-3 py-2"
                value={customerDetails.fullName}
                onChange={(e) => setCustomerDetails((prev) => ({ ...prev, fullName: e.target.value }))}
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-sm font-medium">Email *</span>
              <input
                type="email"
                className="w-full rounded-md border border-zinc-300 px-3 py-2"
                value={customerDetails.email}
                onChange={(e) => setCustomerDetails((prev) => ({ ...prev, email: e.target.value }))}
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-sm font-medium">Phone *</span>
              <input
                className="w-full rounded-md border border-zinc-300 px-3 py-2"
                value={customerDetails.phone}
                onChange={(e) => setCustomerDetails((prev) => ({ ...prev, phone: e.target.value }))}
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-sm font-medium">Address Line 1 *</span>
              <input
                className="w-full rounded-md border border-zinc-300 px-3 py-2"
                value={customerDetails.line1}
                onChange={(e) => setCustomerDetails((prev) => ({ ...prev, line1: e.target.value }))}
              />
            </label>
            <label className="block sm:col-span-2">
              <span className="mb-1 block text-sm font-medium">Address Line 2 (optional)</span>
              <input
                className="w-full rounded-md border border-zinc-300 px-3 py-2"
                value={customerDetails.line2}
                onChange={(e) => setCustomerDetails((prev) => ({ ...prev, line2: e.target.value }))}
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-sm font-medium">City *</span>
              <input
                className="w-full rounded-md border border-zinc-300 px-3 py-2"
                value={customerDetails.city}
                onChange={(e) => setCustomerDetails((prev) => ({ ...prev, city: e.target.value }))}
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-sm font-medium">State/Province *</span>
              <input
                className="w-full rounded-md border border-zinc-300 px-3 py-2"
                value={customerDetails.state}
                onChange={(e) => setCustomerDetails((prev) => ({ ...prev, state: e.target.value }))}
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-sm font-medium">Postal Code *</span>
              <input
                className="w-full rounded-md border border-zinc-300 px-3 py-2"
                value={customerDetails.postalCode}
                onChange={(e) => setCustomerDetails((prev) => ({ ...prev, postalCode: e.target.value }))}
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-sm font-medium">Country *</span>
              <input
                className="w-full rounded-md border border-zinc-300 px-3 py-2"
                value={customerDetails.country}
                onChange={(e) => setCustomerDetails((prev) => ({ ...prev, country: e.target.value }))}
              />
            </label>
          </div>
        </div>

        <div className="rounded-lg border border-zinc-200 p-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-xl font-semibold">Shipping Address</h2>
            <label className="inline-flex items-center gap-2 text-sm font-medium">
              <input
                type="checkbox"
                checked={shippingSameAsCustomer}
                onChange={(e) => setShippingSameAsCustomer(e.target.checked)}
              />
              Same as customer address
            </label>
          </div>
          {!shippingSameAsCustomer && (
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1 block text-sm font-medium">Shipping Address Line 1 *</span>
                <input
                  className="w-full rounded-md border border-zinc-300 px-3 py-2"
                  value={shippingDetails.line1}
                  onChange={(e) => setShippingDetails((prev) => ({ ...prev, line1: e.target.value }))}
                />
              </label>
              <label className="block sm:col-span-2">
                <span className="mb-1 block text-sm font-medium">Shipping Address Line 2 (optional)</span>
                <input
                  className="w-full rounded-md border border-zinc-300 px-3 py-2"
                  value={shippingDetails.line2}
                  onChange={(e) => setShippingDetails((prev) => ({ ...prev, line2: e.target.value }))}
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-sm font-medium">Shipping City *</span>
                <input
                  className="w-full rounded-md border border-zinc-300 px-3 py-2"
                  value={shippingDetails.city}
                  onChange={(e) => setShippingDetails((prev) => ({ ...prev, city: e.target.value }))}
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-sm font-medium">Shipping State/Province *</span>
                <input
                  className="w-full rounded-md border border-zinc-300 px-3 py-2"
                  value={shippingDetails.state}
                  onChange={(e) => setShippingDetails((prev) => ({ ...prev, state: e.target.value }))}
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-sm font-medium">Shipping Postal Code *</span>
                <input
                  className="w-full rounded-md border border-zinc-300 px-3 py-2"
                  value={shippingDetails.postalCode}
                  onChange={(e) => setShippingDetails((prev) => ({ ...prev, postalCode: e.target.value }))}
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-sm font-medium">Shipping Country *</span>
                <input
                  className="w-full rounded-md border border-zinc-300 px-3 py-2"
                  value={shippingDetails.country}
                  onChange={(e) => setShippingDetails((prev) => ({ ...prev, country: e.target.value }))}
                />
              </label>
            </div>
          )}
        </div>

        <h2 className="text-xl font-semibold">Order Details</h2>
        {items.map((item) => {
          const customEntries = formatCustomization(item.customizationPayload);
          return (
            <div key={item.id} className="rounded-lg border border-zinc-200 p-4">
            <div className="flex justify-between gap-4">
              <div>
                <p className="font-medium">{item.product.title}</p>
                {item.variant && <p className="text-sm text-zinc-600">{item.variant.title}</p>}
                <p className="text-sm text-zinc-600">Qty: {item.quantity}</p>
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
              <p className="text-sm font-medium">
                {formatMoney(itemUnitPrice(item) * item.quantity, "CAD", "en-CA")}
              </p>
            </div>
            </div>
          );
        })}
        <label className="block">
          <span className="mb-1 block text-sm font-medium">Order Notes (optional)</span>
          <textarea
            className="w-full rounded-md border border-zinc-300 px-3 py-2"
            rows={4}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </label>
      </div>

      <aside className="h-fit rounded-lg border border-zinc-200 p-4">
        <h3 className="text-lg font-semibold">Pay with Stripe</h3>
        <div className="mt-3 rounded-md border border-zinc-200 bg-zinc-50 p-3 text-xs text-zinc-700">
          <p className="font-semibold text-zinc-800">Order Summary</p>
          <p className="mt-1">{customerDetails.fullName || "Full name pending"}</p>
          <p>{customerDetails.email || "Email pending"}</p>
          <p>{customerDetails.phone || "Phone pending"}</p>
          <p className="mt-1">
            {[customerDetails.line1, customerDetails.line2].filter(Boolean).join(", ") || "Address pending"}
          </p>
          <p>
            {[customerDetails.city, customerDetails.state, customerDetails.postalCode, customerDetails.country]
              .filter(Boolean)
              .join(", ") || "Location pending"}
          </p>
          <p className="mt-2 font-semibold text-zinc-800">Shipping</p>
          {shippingSameAsCustomer ? (
            <p>Same as customer address</p>
          ) : (
            <>
              <p>{[shippingDetails.line1, shippingDetails.line2].filter(Boolean).join(", ") || "Shipping pending"}</p>
              <p>
                {[shippingDetails.city, shippingDetails.state, shippingDetails.postalCode, shippingDetails.country]
                  .filter(Boolean)
                  .join(", ") || "Shipping location pending"}
              </p>
            </>
          )}
        </div>
        <div className="mt-3 flex items-center justify-between text-sm">
          <span>Subtotal</span>
          <span>{formatMoney(cartSummary?.subtotal ?? subtotal, "CAD", "en-CA")}</span>
        </div>
        {cartSummary?.appliedCoupon && (
          <div className="mt-2 flex items-center justify-between text-sm text-emerald-700">
            <span>
              Coupon ({cartSummary.appliedCoupon.code} - {cartSummary.appliedCoupon.discountPercent}%)
            </span>
            <span>-{formatMoney(cartSummary.appliedCoupon.discountAmount, "CAD", "en-CA")}</span>
          </div>
        )}
        <div className="mt-2 flex items-center justify-between text-sm font-semibold">
          <span>Total</span>
          <span>{formatMoney(cartSummary?.total ?? subtotal, "CAD", "en-CA")}</span>
        </div>
        <p className="mt-2 text-xs text-zinc-500">You will be redirected to secure Stripe checkout.</p>
        <button
          type="button"
          disabled={pending || !isCheckoutValid}
          onClick={startCheckout}
          className="mt-4 w-full rounded-md bg-black px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
        >
          {pending ? "Redirecting..." : "Proceed to Payment"}
        </button>
        {!isCheckoutValid && (
          <p className="mt-2 text-xs text-rose-600">Please fill all required customer and shipping details to continue.</p>
        )}
      </aside>
    </div>
  );
}
