"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

type BlogRow = {
  id: string;
  title: string;
  slug: string;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  isFeatured: boolean;
  authorName: string | null;
  publishedAt: string | null;
  createdAt: string;
};

type Props = {
  items: BlogRow[];
};

export function AdminBlogsTable({ items }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [busyId, setBusyId] = useState<string | null>(null);

  async function patchBlog(id: string, payload: Record<string, unknown>) {
    setBusyId(id);
    try {
      const res = await fetch(`/api/admin/blogs/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? "Failed to update blog.");
      }
      router.refresh();
    } catch (error) {
      alert(error instanceof Error ? error.message : "Failed to update blog.");
    } finally {
      setBusyId(null);
    }
  }

  async function deleteBlog(id: string) {
    const ok = window.confirm("Delete this blog permanently?");
    if (!ok) return;

    setBusyId(id);
    try {
      const res = await fetch(`/api/admin/blogs/${id}`, { method: "DELETE" });
      if (!res.ok && res.status !== 204) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? "Failed to delete blog.");
      }
      router.refresh();
    } catch (error) {
      alert(error instanceof Error ? error.message : "Failed to delete blog.");
    } finally {
      setBusyId(null);
    }
  }

  if (items.length === 0) {
    return <p className="p-6 text-sm text-zinc-600">No blog posts yet.</p>;
  }

  return (
    <table className="w-full text-left text-sm">
      <thead className="bg-zinc-50 text-zinc-600">
        <tr>
          <th className="px-4 py-3">Title</th>
          <th className="px-4 py-3">Slug</th>
          <th className="px-4 py-3">Author</th>
          <th className="px-4 py-3">Status</th>
          <th className="px-4 py-3">Featured</th>
          <th className="px-4 py-3">Published</th>
          <th className="px-4 py-3">Actions</th>
        </tr>
      </thead>
      <tbody>
        {items.map((item) => (
          <tr key={item.id} className="border-t border-zinc-100">
            <td className="px-4 py-3 font-medium">{item.title}</td>
            <td className="px-4 py-3 text-zinc-500">/{item.slug}</td>
            <td className="px-4 py-3">{item.authorName || "Admin"}</td>
            <td className="px-4 py-3">
              <select
                value={item.status}
                disabled={pending || busyId === item.id}
                onChange={(event) =>
                  startTransition(() =>
                    void patchBlog(item.id, { status: event.target.value }),
                  )
                }
                className="rounded border border-zinc-300 px-2 py-1 text-xs"
              >
                <option value="DRAFT">DRAFT</option>
                <option value="PUBLISHED">PUBLISHED</option>
                <option value="ARCHIVED">ARCHIVED</option>
              </select>
            </td>
            <td className="px-4 py-3">
              <label className="inline-flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={item.isFeatured}
                  disabled={pending || busyId === item.id}
                  onChange={(event) =>
                    startTransition(() =>
                      void patchBlog(item.id, { isFeatured: event.target.checked }),
                    )
                  }
                />
                <span>{item.isFeatured ? "Yes" : "No"}</span>
              </label>
            </td>
            <td className="px-4 py-3 text-zinc-500">
              {item.publishedAt ? new Date(item.publishedAt).toLocaleDateString("en-CA") : "-"}
            </td>
            <td className="px-4 py-3">
              <div className="flex gap-2">
                <Link
                  href={`/admin/blogs/${item.id}/edit`}
                  className="rounded border border-zinc-300 px-2 py-1 text-xs"
                >
                  Edit
                </Link>
                <button
                  type="button"
                  onClick={() => startTransition(() => void deleteBlog(item.id))}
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
