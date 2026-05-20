"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { formatMoney } from "@/src/lib/utils/money";

type ProductRow = {
  id: string;
  title: string;
  categoryName: string;
  productType: "CANVAS" | "NEON";
  customizationType: "NONE" | "CANVAS" | "NEON";
  price: number;
  status: "DRAFT" | "ACTIVE" | "ARCHIVED";
  isFeatured: boolean;
};

type Props = {
  items: ProductRow[];
};

export function AdminProductsTable({ items }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [busyId, setBusyId] = useState<string | null>(null);

  async function patchProduct(id: string, payload: Record<string, unknown>) {
    setBusyId(id);
    try {
      const res = await fetch(`/api/admin/products/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? "Failed to update product.");
      }
      router.refresh();
    } catch (error) {
      alert(error instanceof Error ? error.message : "Failed to update product.");
    } finally {
      setBusyId(null);
    }
  }

  async function deleteProduct(id: string) {
    const ok = window.confirm("Delete this product permanently?");
    if (!ok) return;

    setBusyId(id);
    try {
      const res = await fetch(`/api/admin/products/${id}`, { method: "DELETE" });
      if (!res.ok && res.status !== 204) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? "Failed to delete product.");
      }
      router.refresh();
    } catch (error) {
      alert(error instanceof Error ? error.message : "Failed to delete product.");
    } finally {
      setBusyId(null);
    }
  }

  async function duplicateProduct(id: string) {
    setBusyId(id);
    try {
      const res = await fetch(`/api/admin/products/${id}/duplicate`, { method: "POST" });
      const body = (await res.json().catch(() => ({}))) as { error?: string; item?: { id: string } };
      if (!res.ok || !body.item?.id) {
        throw new Error(body.error ?? "Failed to duplicate product.");
      }
      router.push(`/admin/products/${body.item.id}/edit`);
      router.refresh();
    } catch (error) {
      alert(error instanceof Error ? error.message : "Failed to duplicate product.");
    } finally {
      setBusyId(null);
    }
  }

  if (items.length === 0) {
    return <p className="p-6 text-sm text-zinc-600">No products found.</p>;
  }

  return (
    <table className="w-full text-left text-sm">
      <thead className="bg-zinc-50 text-zinc-600">
        <tr>
          <th className="px-4 py-3">Title</th>
          <th className="px-4 py-3">Category</th>
          <th className="px-4 py-3">Type</th>
          <th className="px-4 py-3">Custom</th>
          <th className="px-4 py-3">Price</th>
          <th className="px-4 py-3">Status</th>
          <th className="px-4 py-3">Featured</th>
          <th className="px-4 py-3">Actions</th>
        </tr>
      </thead>
      <tbody>
        {items.map((item) => (
          <tr key={item.id} className="border-t border-zinc-100">
            <td className="px-4 py-3 font-medium">{item.title}</td>
            <td className="px-4 py-3">{item.categoryName}</td>
            <td className="px-4 py-3">{item.productType}</td>
            <td className="px-4 py-3">{item.customizationType}</td>
            <td className="px-4 py-3">{formatMoney(item.price, "CAD", "en-CA")}</td>
            <td className="px-4 py-3">
              <select
                value={item.status}
                disabled={pending || busyId === item.id}
                onChange={(e) =>
                  startTransition(() =>
                    void patchProduct(item.id, { status: e.target.value }),
                  )
                }
                className="rounded border border-zinc-300 px-2 py-1 text-xs"
              >
                <option value="DRAFT">DRAFT</option>
                <option value="ACTIVE">ACTIVE</option>
                <option value="ARCHIVED">ARCHIVED</option>
              </select>
            </td>
            <td className="px-4 py-3">
              <label className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={item.isFeatured}
                  disabled={pending || busyId === item.id}
                  onChange={(e) =>
                    startTransition(() =>
                      void patchProduct(item.id, { isFeatured: e.target.checked }),
                    )
                  }
                />
                <span>{item.isFeatured ? "Yes" : "No"}</span>
              </label>
            </td>
            <td className="px-4 py-3">
              <div className="flex gap-2">
                <Link
                  href={`/admin/products/${item.id}/edit`}
                  className="rounded border border-zinc-300 px-2 py-1 text-xs"
                >
                  Edit
                </Link>
                <button
                  type="button"
                  onClick={() => startTransition(() => void duplicateProduct(item.id))}
                  disabled={pending || busyId === item.id}
                  className="rounded border border-zinc-300 px-2 py-1 text-xs disabled:opacity-60"
                >
                  Duplicate
                </button>
                <button
                  type="button"
                  onClick={() => startTransition(() => void deleteProduct(item.id))}
                  disabled={pending || busyId === item.id}
                  className="rounded border border-red-300 px-2 py-1 text-xs text-red-600 disabled:opacity-60"
                >
                  Delete
                </button>
              </div>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
