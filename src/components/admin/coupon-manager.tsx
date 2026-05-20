"use client";

import { useMemo, useState, useTransition } from "react";

type ProductOption = {
  id: string;
  title: string;
  slug: string;
};

type CouponRow = {
  id: string;
  code: string;
  title: string | null;
  discountPercent: number;
  startsAt: string | null;
  endsAt: string | null;
  isActive: boolean;
  appliesToAll: boolean;
  products: Array<{ productId: string; title: string; slug: string }>;
  createdAt: string;
};

type ApiCouponRow = {
  id: string;
  code: string;
  title: string | null;
  discountPercent: number | string;
  startsAt: string | null;
  endsAt: string | null;
  isActive: boolean;
  appliesToAll: boolean;
  createdAt: string;
  products: Array<
    | { productId: string; title: string; slug: string }
    | { productId: string; product?: { title?: string; slug?: string } }
  >;
};

type Props = {
  initialCoupons: CouponRow[];
  products: ProductOption[];
};

type CouponDraft = {
  code: string;
  title: string;
  discountPercent: string;
  startsAt: string;
  endsAt: string;
  isActive: boolean;
  appliesToAll: boolean;
  productIds: string[];
};

const EMPTY_DRAFT: CouponDraft = {
  code: "",
  title: "",
  discountPercent: "10",
  startsAt: "",
  endsAt: "",
  isActive: true,
  appliesToAll: true,
  productIds: [],
};

function normalizeCoupon(item: ApiCouponRow): CouponRow {
  return {
    id: item.id,
    code: item.code,
    title: item.title ?? null,
    discountPercent: Number(item.discountPercent),
    startsAt: item.startsAt ?? null,
    endsAt: item.endsAt ?? null,
    isActive: item.isActive,
    appliesToAll: item.appliesToAll,
    createdAt: item.createdAt,
    products: item.products.map((entry) => ({
      productId: entry.productId,
      title: "title" in entry ? entry.title : entry.product?.title ?? "Product",
      slug: "slug" in entry ? entry.slug : entry.product?.slug ?? "",
    })),
  };
}

function toLocalDateTimeValue(value: string | null) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

function fromLocalDateTimeValue(value: string) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

export function CouponManager({ initialCoupons, products }: Props) {
  const [coupons, setCoupons] = useState<CouponRow[]>(initialCoupons);
  const [draft, setDraft] = useState<CouponDraft>(EMPTY_DRAFT);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const editingCoupon = useMemo(
    () => coupons.find((coupon) => coupon.id === editingId) ?? null,
    [coupons, editingId],
  );

  function resetDraft() {
    setDraft(EMPTY_DRAFT);
    setEditingId(null);
  }

  function startEdit(coupon: CouponRow) {
    setEditingId(coupon.id);
    setDraft({
      code: coupon.code,
      title: coupon.title ?? "",
      discountPercent: String(coupon.discountPercent),
      startsAt: toLocalDateTimeValue(coupon.startsAt),
      endsAt: toLocalDateTimeValue(coupon.endsAt),
      isActive: coupon.isActive,
      appliesToAll: coupon.appliesToAll,
      productIds: coupon.products.map((item) => item.productId),
    });
    setError(null);
    setSuccess(null);
  }

  function toggleProduct(productId: string) {
    setDraft((prev) => ({
      ...prev,
      productIds: prev.productIds.includes(productId)
        ? prev.productIds.filter((id) => id !== productId)
        : [...prev.productIds, productId],
    }));
  }

  async function saveCoupon() {
    setError(null);
    setSuccess(null);
    startTransition(async () => {
      try {
        const payload = {
          code: draft.code,
          title: draft.title,
          discountPercent: Number(draft.discountPercent),
          startsAt: fromLocalDateTimeValue(draft.startsAt),
          endsAt: fromLocalDateTimeValue(draft.endsAt),
          isActive: draft.isActive,
          appliesToAll: draft.appliesToAll,
          productIds: draft.appliesToAll ? [] : draft.productIds,
        };

        const endpoint = editingId ? `/api/admin/coupons/${editingId}` : "/api/admin/coupons";
        const method = editingId ? "PATCH" : "POST";
        const response = await fetch(endpoint, {
          method,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const body = (await response.json().catch(() => ({}))) as { error?: string; item?: ApiCouponRow };
        if (!response.ok || !body.item) {
          throw new Error(body.error ?? "Failed to save coupon.");
        }
        const normalized = normalizeCoupon(body.item);

        setCoupons((prev) =>
          editingId
            ? prev.map((item) => (item.id === normalized.id ? normalized : item))
            : [normalized, ...prev],
        );
        setSuccess(editingId ? "Coupon updated." : "Coupon created.");
        resetDraft();
      } catch (saveError) {
        setError(saveError instanceof Error ? saveError.message : "Failed to save coupon.");
      }
    });
  }

  async function removeCoupon(id: string) {
    setError(null);
    setSuccess(null);
    startTransition(async () => {
      const response = await fetch(`/api/admin/coupons/${id}`, { method: "DELETE" });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        setError(body.error ?? "Failed to delete coupon.");
        return;
      }
      setCoupons((prev) => prev.filter((item) => item.id !== id));
      if (editingId === id) resetDraft();
      setSuccess("Coupon deleted.");
    });
  }

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-zinc-200 p-5">
        <h2 className="text-lg font-semibold">{editingCoupon ? `Edit Coupon ${editingCoupon.code}` : "Create Coupon"}</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-sm font-medium">Code *</span>
            <input
              className="w-full rounded-md border border-zinc-300 px-3 py-2 uppercase"
              value={draft.code}
              onChange={(e) => setDraft((prev) => ({ ...prev, code: e.target.value.toUpperCase() }))}
              placeholder="SAVE20"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-medium">Title (optional)</span>
            <input
              className="w-full rounded-md border border-zinc-300 px-3 py-2"
              value={draft.title}
              onChange={(e) => setDraft((prev) => ({ ...prev, title: e.target.value }))}
              placeholder="Spring Neon Sale"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-medium">Discount % *</span>
            <input
              type="number"
              min={0.01}
              max={100}
              step="0.01"
              className="w-full rounded-md border border-zinc-300 px-3 py-2"
              value={draft.discountPercent}
              onChange={(e) => setDraft((prev) => ({ ...prev, discountPercent: e.target.value }))}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-medium">Starts At (optional)</span>
            <input
              type="datetime-local"
              className="w-full rounded-md border border-zinc-300 px-3 py-2"
              value={draft.startsAt}
              onChange={(e) => setDraft((prev) => ({ ...prev, startsAt: e.target.value }))}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-medium">Ends At (optional)</span>
            <input
              type="datetime-local"
              className="w-full rounded-md border border-zinc-300 px-3 py-2"
              value={draft.endsAt}
              onChange={(e) => setDraft((prev) => ({ ...prev, endsAt: e.target.value }))}
            />
          </label>
          <label className="inline-flex items-center gap-2 self-end pb-2 text-sm font-medium">
            <input
              type="checkbox"
              checked={draft.isActive}
              onChange={(e) => setDraft((prev) => ({ ...prev, isActive: e.target.checked }))}
            />
            Active coupon
          </label>
        </div>

        <div className="mt-4 rounded-md border border-zinc-200 p-3">
          <label className="inline-flex items-center gap-2 text-sm font-medium">
            <input
              type="checkbox"
              checked={draft.appliesToAll}
              onChange={(e) => setDraft((prev) => ({ ...prev, appliesToAll: e.target.checked, productIds: e.target.checked ? [] : prev.productIds }))}
            />
            Apply to all active products
          </label>
          {!draft.appliesToAll && (
            <div className="mt-3 grid max-h-48 gap-2 overflow-auto rounded-md border border-zinc-200 p-2 sm:grid-cols-2">
              {products.map((product) => (
                <label key={product.id} className="inline-flex items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={draft.productIds.includes(product.id)}
                    onChange={() => toggleProduct(product.id)}
                  />
                  <span>{product.title}</span>
                </label>
              ))}
            </div>
          )}
        </div>

        <div className="mt-4 flex gap-2">
          <button
            type="button"
            disabled={pending}
            onClick={saveCoupon}
            className="rounded-md bg-black px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
          >
            {pending ? "Saving..." : editingCoupon ? "Update Coupon" : "Create Coupon"}
          </button>
          {editingCoupon && (
            <button
              type="button"
              disabled={pending}
              onClick={resetDraft}
              className="rounded-md border border-zinc-300 px-4 py-2 text-sm"
            >
              Cancel Edit
            </button>
          )}
        </div>
        {error && <p className="mt-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        {success && <p className="mt-3 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{success}</p>}
      </section>

      <section className="rounded-xl border border-zinc-200">
        <div className="border-b border-zinc-200 px-4 py-3">
          <h2 className="font-semibold">Active & Historical Coupons</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-zinc-50 text-zinc-600">
              <tr>
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">Discount</th>
                <th className="px-4 py-3">Window</th>
                <th className="px-4 py-3">Scope</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {coupons.length === 0 ? (
                <tr>
                  <td className="px-4 py-6 text-zinc-500" colSpan={6}>
                    No coupons yet.
                  </td>
                </tr>
              ) : (
                coupons.map((coupon) => (
                  <tr key={coupon.id} className="border-t border-zinc-100">
                    <td className="px-4 py-3">
                      <p className="font-semibold">{coupon.code}</p>
                      {coupon.title && <p className="text-xs text-zinc-500">{coupon.title}</p>}
                    </td>
                    <td className="px-4 py-3">{coupon.discountPercent}%</td>
                    <td className="px-4 py-3 text-xs text-zinc-600">
                      <p>{coupon.startsAt ? new Date(coupon.startsAt).toLocaleString("en-CA") : "Immediate"}</p>
                      <p>{coupon.endsAt ? `to ${new Date(coupon.endsAt).toLocaleString("en-CA")}` : "No end date"}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-zinc-600">
                      {coupon.appliesToAll
                        ? "All products"
                        : coupon.products.map((item) => item.title).join(", ") || "No products"}
                    </td>
                    <td className="px-4 py-3">{coupon.isActive ? "ACTIVE" : "INACTIVE"}</td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => startEdit(coupon)}
                          className="rounded border border-zinc-300 px-2 py-1 text-xs"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => removeCoupon(coupon.id)}
                          className="rounded border border-red-300 px-2 py-1 text-xs text-red-600"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
