"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

type ProductEditData = {
  id: string;
  title: string;
  slug: string;
  description: string;
  basePrice: number;
  compareAtPrice: number | null;
  status: "DRAFT" | "ACTIVE" | "ARCHIVED";
  isFeatured: boolean;
  seoTitle: string;
  seoDescription: string;
};

type Props = {
  item: ProductEditData;
};

export function ProductEditForm({ item }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [form, setForm] = useState<ProductEditData>(item);

  function setField<K extends keyof ProductEditData>(key: K, value: ProductEditData[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    startTransition(async () => {
      try {
        const payload = {
          title: form.title.trim(),
          slug: form.slug.trim().toLowerCase(),
          description: form.description.trim(),
          basePrice: Number(form.basePrice),
          compareAtPrice: form.compareAtPrice == null ? undefined : Number(form.compareAtPrice),
          status: form.status,
          isFeatured: form.isFeatured,
          seoTitle: form.seoTitle.trim(),
          seoDescription: form.seoDescription.trim(),
        };

        const res = await fetch(`/api/admin/products/${form.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const body = (await res.json().catch(() => ({}))) as { error?: string };

        if (!res.ok) {
          throw new Error(body.error ?? "Failed to update product.");
        }

        setSuccess("Product updated.");
        router.refresh();
      } catch (submitError) {
        setError(submitError instanceof Error ? submitError.message : "Failed to update product.");
      }
    });
  }

  async function onDelete() {
    const ok = window.confirm("Delete this product permanently?");
    if (!ok) return;
    setError(null);
    setSuccess(null);

    startTransition(async () => {
      try {
        const res = await fetch(`/api/admin/products/${form.id}`, { method: "DELETE" });
        if (!res.ok && res.status !== 204) {
          const body = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(body.error ?? "Failed to delete product.");
        }
        router.push("/admin/products");
        router.refresh();
      } catch (deleteError) {
        setError(deleteError instanceof Error ? deleteError.message : "Failed to delete product.");
      }
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4 rounded-xl border border-zinc-200 p-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block sm:col-span-2">
          <span className="mb-1 block text-sm font-medium">Title</span>
          <input
            className="w-full rounded-md border border-zinc-300 px-3 py-2"
            value={form.title}
            onChange={(e) => setField("title", e.target.value)}
          />
        </label>

        <label className="block sm:col-span-2">
          <span className="mb-1 block text-sm font-medium">Slug</span>
          <input
            className="w-full rounded-md border border-zinc-300 px-3 py-2"
            value={form.slug}
            onChange={(e) => setField("slug", e.target.value)}
          />
        </label>

        <label className="block sm:col-span-2">
          <span className="mb-1 block text-sm font-medium">Description</span>
          <textarea
            rows={3}
            className="w-full rounded-md border border-zinc-300 px-3 py-2"
            value={form.description}
            onChange={(e) => setField("description", e.target.value)}
          />
        </label>

        <label className="block">
          <span className="mb-1 block text-sm font-medium">Base Price</span>
          <input
            type="number"
            min={0}
            step="0.01"
            className="w-full rounded-md border border-zinc-300 px-3 py-2"
            value={form.basePrice}
            onChange={(e) => setField("basePrice", Number(e.target.value))}
          />
        </label>

        <label className="block">
          <span className="mb-1 block text-sm font-medium">Compare At Price</span>
          <input
            type="number"
            min={0}
            step="0.01"
            className="w-full rounded-md border border-zinc-300 px-3 py-2"
            value={form.compareAtPrice ?? ""}
            onChange={(e) => setField("compareAtPrice", e.target.value ? Number(e.target.value) : null)}
          />
        </label>

        <label className="block">
          <span className="mb-1 block text-sm font-medium">Status</span>
          <select
            className="w-full rounded-md border border-zinc-300 px-3 py-2"
            value={form.status}
            onChange={(e) => setField("status", e.target.value as ProductEditData["status"])}
          >
            <option value="DRAFT">DRAFT</option>
            <option value="ACTIVE">ACTIVE</option>
            <option value="ARCHIVED">ARCHIVED</option>
          </select>
        </label>

        <label className="block">
          <span className="mb-1 block text-sm font-medium">Featured</span>
          <div className="mt-2">
            <label className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.isFeatured}
                onChange={(e) => setField("isFeatured", e.target.checked)}
              />
              <span className="text-sm">{form.isFeatured ? "Yes" : "No"}</span>
            </label>
          </div>
        </label>

        <label className="block sm:col-span-2">
          <span className="mb-1 block text-sm font-medium">SEO Title</span>
          <input
            className="w-full rounded-md border border-zinc-300 px-3 py-2"
            value={form.seoTitle}
            onChange={(e) => setField("seoTitle", e.target.value)}
          />
        </label>

        <label className="block sm:col-span-2">
          <span className="mb-1 block text-sm font-medium">SEO Description</span>
          <textarea
            rows={3}
            className="w-full rounded-md border border-zinc-300 px-3 py-2"
            value={form.seoDescription}
            onChange={(e) => setField("seoDescription", e.target.value)}
          />
        </label>
      </div>

      {error && <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      {success && <p className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{success}</p>}

      <div className="flex flex-wrap gap-2">
        <button
          type="submit"
          disabled={pending}
          className="rounded-md bg-black px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
        >
          {pending ? "Saving..." : "Save Changes"}
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => void onDelete()}
          className="rounded-md border border-red-300 px-4 py-2 text-sm font-medium text-red-600 disabled:opacity-60"
        >
          Delete Product
        </button>
      </div>
    </form>
  );
}
