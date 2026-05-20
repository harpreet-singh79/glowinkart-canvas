import { prisma } from "@/src/lib/db/prisma";
import { formatMoney } from "@/src/lib/utils/money";
import { OrderStatusControl } from "@/src/components/admin/order-status-control";

type ParsedCustomerDetails = {
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  billingAddress?: string;
  billingCityState?: string;
  billingPostalCountry?: string;
  shippingAddress?: string;
  shippingCityState?: string;
  shippingPostalCountry?: string;
};

type OrderRow = {
  id: string;
  orderNumber: string;
  createdAt: Date;
  status: string;
  trackingNumber: string | null;
  totalAmount: number;
  currency: string | null;
  user?: {
    email: string | null;
    fullName: string | null;
    phone: string | null;
  } | null;
  shippingAddress: {
    fullName: string;
    phone: string;
    line1: string;
    line2: string | null;
    city: string;
    state: string;
    postalCode: string;
    country: string;
  } | null;
  notes: string | null;
  payments: { status: string }[];
  items: {
    id: string;
    productTitleSnapshot: string;
    skuSnapshot: string | null;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
    customizationPayload: Record<string, unknown> | null;
    customDesignUrl: string | null;
  }[];
};

type RawOrderRow = {
  id: string;
  orderNumber: string;
  createdAt: Date;
  status: string;
  trackingNumber: string | null;
  totalAmount: number | { toString(): string };
  currency: string | null;
  user?: {
    email: string | null;
    fullName: string | null;
    phone: string | null;
  } | null;
  shippingAddress: {
    fullName: string;
    phone: string;
    line1: string;
    line2: string | null;
    city: string;
    state: string;
    postalCode: string;
    country: string;
  } | null;
  notes: string | null;
  payments: { status: string }[];
  items: {
    id: string;
    productTitleSnapshot: string;
    skuSnapshot: string | null;
    quantity: number;
    unitPrice: number | { toString(): string };
    lineTotal: number | { toString(): string };
    customizationPayload: unknown;
    customDesignUrl: string | null;
  }[];
};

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
    selectedColor: "Selected Color",
  };
  return Object.entries(payload)
    .filter(([key, value]) => key !== "calculatedUnitPrice" && value != null && String(value).trim() !== "")
    .map(([key, value]) => ({
      label: labelMap[key] ?? key,
      value: String(value),
    }));
}

function parseCustomerDetailsFromNotes(notes: string | null): ParsedCustomerDetails {
  if (!notes) return {};
  const tokens = notes
    .split("\n")
    .flatMap((line) => line.split("|"))
    .map((part) => part.trim())
    .filter(Boolean);

  const findValue = (labels: string[]) => {
    const match = tokens.find((token) => {
      const lower = token.toLowerCase();
      return labels.some((label) => lower.startsWith(`${label.toLowerCase()}:`));
    });
    return match?.split(":").slice(1).join(":").trim();
  };

  return {
    customerName: findValue(["Customer Name", "Name"]),
    customerEmail: findValue(["Customer Email", "Email"]),
    customerPhone: findValue(["Customer Phone", "Phone"]),
    billingAddress: findValue(["Billing Address", "Address"]),
    billingCityState: findValue(["Billing City/State", "City/State"]),
    billingPostalCountry: findValue(["Billing Postal/Country", "Postal/Country"]),
    shippingAddress: findValue(["Shipping Address"]),
    shippingCityState: findValue(["Shipping City/State"]),
    shippingPostalCountry: findValue(["Shipping Postal/Country"]),
  };
}

export default async function AdminOrdersPage() {
  const orders = await prisma.order.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      user: {
        select: {
          email: true,
          fullName: true,
          phone: true,
        },
      },
      shippingAddress: {
        select: {
          fullName: true,
          phone: true,
          line1: true,
          line2: true,
          city: true,
          state: true,
          postalCode: true,
          country: true,
        },
      },
      payments: {
        orderBy: { createdAt: "desc" },
        take: 1,
      },
      items: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          productTitleSnapshot: true,
          skuSnapshot: true,
          quantity: true,
          unitPrice: true,
          lineTotal: true,
          customizationPayload: true,
          customDesignUrl: true,
        },
      },
    },
  });

  const items: OrderRow[] = (orders as RawOrderRow[]).map((order: RawOrderRow) => ({
    id: order.id,
    orderNumber: order.orderNumber,
    createdAt: order.createdAt,
    status: order.status,
    trackingNumber: order.trackingNumber,
    totalAmount: Number(order.totalAmount),
    currency: order.currency,
    user: order.user,
    shippingAddress: order.shippingAddress,
    notes: order.notes,
    payments: order.payments.map((payment) => ({ status: payment.status })),
    items: order.items.map((orderItem) => ({
      id: orderItem.id,
      productTitleSnapshot: orderItem.productTitleSnapshot,
      skuSnapshot: orderItem.skuSnapshot,
      quantity: orderItem.quantity,
      unitPrice: Number(orderItem.unitPrice),
      lineTotal: Number(orderItem.lineTotal),
      customizationPayload:
        orderItem.customizationPayload && typeof orderItem.customizationPayload === "object"
          ? (orderItem.customizationPayload as Record<string, unknown>)
          : null,
      customDesignUrl: orderItem.customDesignUrl,
    })),
  }));

  return (
    <main className="mx-auto w-full max-w-6xl px-6 py-12">
      <h1 className="text-2xl font-semibold">Admin Orders</h1>
      <p className="mt-2 text-zinc-600">Track payment, production, and fulfillment state.</p>

      <div className="mt-6 space-y-3">
        {items.length === 0 ? (
          <div className="rounded-xl border border-fuchsia-900/50 bg-[#14061f]/90 px-4 py-6 text-sm text-zinc-300">No orders yet.</div>
        ) : (
          items.map((item: OrderRow) => {
            const parsed = parseCustomerDetailsFromNotes(item.notes);
            const customerName = item.shippingAddress?.fullName || item.user?.fullName || parsed.customerName || "Guest";
            const customerEmail = item.user?.email || parsed.customerEmail || "-";
            const line1 =
              [item.shippingAddress?.line1, item.shippingAddress?.line2].filter(Boolean).join(", ") ||
              parsed.shippingAddress ||
              parsed.billingAddress ||
              "-";
            const line2 =
              [item.shippingAddress?.city, item.shippingAddress?.state, item.shippingAddress?.postalCode, item.shippingAddress?.country]
                .filter(Boolean)
                .join(", ") ||
              [parsed.shippingCityState, parsed.shippingPostalCountry].filter(Boolean).join(", ") ||
              [parsed.billingCityState, parsed.billingPostalCountry].filter(Boolean).join(", ") ||
              "-";

            return (
              <details
                key={item.id}
                className="group overflow-hidden rounded-xl border border-fuchsia-900/50 bg-[linear-gradient(135deg,rgba(38,12,54,0.95),rgba(13,8,31,0.96))] shadow-[0_0_0_1px_rgba(217,70,239,0.08)]"
              >
                <summary className="cursor-pointer list-none px-4 py-3">
                  <div className="grid gap-3 text-sm sm:grid-cols-[1.5fr_1.5fr_1fr_auto] sm:items-center">
                    <div>
                      <p className="font-semibold text-zinc-100">{item.orderNumber}</p>
                      <p className="text-xs text-zinc-400">{new Date(item.createdAt).toLocaleString("en-CA")}</p>
                    </div>
                    <div>
                      <p className="font-medium text-zinc-100">{customerName}</p>
                      <p className="text-xs text-zinc-400">{customerEmail}</p>
                    </div>
                    <div>
                      <p className="text-xs text-zinc-400">Payment</p>
                      <p className="font-medium text-zinc-100">{item.payments[0]?.status || "INITIATED"}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-zinc-400">Total</p>
                      <p className="font-semibold text-zinc-100">{formatMoney(item.totalAmount, item.currency || "CAD", "en-CA")}</p>
                    </div>
                  </div>
                </summary>

                <div className="border-t border-fuchsia-900/40 bg-[linear-gradient(180deg,rgba(20,8,37,0.95),rgba(10,7,22,0.96))] px-4 py-4">
                  <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
                    <div className="space-y-3">
                      <div className="rounded-md border border-fuchsia-900/40 bg-[#110a20]/95 p-3 text-xs">
                        <p className="font-semibold text-zinc-200">Customer</p>
                        <p className="mt-1 text-zinc-100">{customerName}</p>
                        <p className="text-zinc-300">{customerEmail}</p>
                        <p className="text-zinc-300">{item.shippingAddress?.phone || item.user?.phone || parsed.customerPhone || "-"}</p>
                      </div>
                      <div className="rounded-md border border-fuchsia-900/40 bg-[#110a20]/95 p-3 text-xs">
                        <p className="font-semibold text-zinc-200">Shipping</p>
                        <p className="mt-1 text-zinc-100">{line1}</p>
                        <p className="text-zinc-300">{line2}</p>
                      </div>
                      <div className="rounded-md border border-fuchsia-900/40 bg-[#110a20]/95 p-3 text-xs">
                        <p className="font-semibold text-zinc-200">Status Controls</p>
                        <div className="mt-2">
                          <OrderStatusControl
                            orderId={item.id}
                            currentStatus={item.status}
                            currentTrackingNumber={item.trackingNumber}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <p className="text-sm font-semibold text-zinc-100">Order Items</p>
                      {item.items.map((orderItem) => {
                        const customEntries = formatCustomization(orderItem.customizationPayload);
                        return (
                          <div
                            key={orderItem.id}
                            className="rounded-md border border-fuchsia-900/40 bg-[#110a20]/95 px-3 py-2 text-xs"
                          >
                            <p className="font-medium text-zinc-100">{orderItem.productTitleSnapshot}</p>
                            <p className="text-zinc-300">
                              Qty: {orderItem.quantity} | Unit: {formatMoney(orderItem.unitPrice, item.currency || "CAD", "en-CA")} | Line Total:{" "}
                              {formatMoney(orderItem.lineTotal, item.currency || "CAD", "en-CA")}
                            </p>
                            {orderItem.skuSnapshot && <p className="text-zinc-300">SKU: {orderItem.skuSnapshot}</p>}
                            {customEntries.length > 0 && (
                              <div className="mt-1 space-y-1">
                                {customEntries.map((entry) => (
                                  <p key={`${orderItem.id}-${entry.label}`} className="text-zinc-300">
                                    <span className="font-medium text-zinc-200">{entry.label}:</span> {entry.value}
                                  </p>
                                ))}
                              </div>
                            )}
                            {orderItem.customDesignUrl && (
                              <a href={orderItem.customDesignUrl} target="_blank" rel="noreferrer" className="mt-1 inline-block underline">
                                View uploaded file
                              </a>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </details>
            );
          })
        )}
      </div>
    </main>
  );
}
