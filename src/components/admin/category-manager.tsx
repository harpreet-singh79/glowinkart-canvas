"use client";

import { useMemo, useState, useTransition } from "react";

type CategoryRow = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  featuredImageUrl: string | null;
  isFeatured: boolean;
  sortOrder: number;
  _count: {
    products: number;
  };
};

type Props = {
  initialItems: CategoryRow[];
};

type FormState = {
  name: string;
  slug: string;
  description: string;
  featuredImageUrl: string;
  isFeatured: boolean;
  sortOrder: number;
};

function slugify(text: string) {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

function newCategoryForm(): FormState {
  return {
    name: "",
    slug: "",
    description: "",
    featuredImageUrl: "",
    isFeatured: true,
    sortOrder: 0,
  };
}

export function CategoryManager({ initialItems }: Props) {
  const [items, setItems] = useState<CategoryRow[]>(initialItems);
  const [createForm, setCreateForm] = useState<FormState>(newCategoryForm());
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<FormState>(newCategoryForm());
  const [editOriginalImageUrl, setEditOriginalImageUrl] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [uploadingCreateImage, setUploadingCreateImage] = useState(false);
  const [uploadingEditImage, setUploadingEditImage] = useState(false);

  const sortedItems = useMemo(
    () =>
      [...items].sort((a, b) => {
        if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
        return a.name.localeCompare(b.name);
      }),
    [items],
  );

  async function createCategory() {
    setError(null);
    setSuccess(null);
    const payload = {
      ...createForm,
      name: createForm.name.trim(),
      slug: (createForm.slug.trim() || slugify(createForm.name)).toLowerCase(),
      description: createForm.description.trim(),
      featuredImageUrl: createForm.featuredImageUrl.trim(),
    };

    if (!payload.name || !payload.slug) {
      setError("Name and slug are required.");
      return;
    }

    startTransition(async () => {
      try {
        const res = await fetch("/api/admin/categories", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const body = (await res.json().catch(() => ({}))) as { error?: string; item?: CategoryRow };
        if (!res.ok || !body.item) throw new Error(body.error ?? "Failed to create category.");

        setItems((prev) => [{ ...body.item, _count: { products: 0 } }, ...prev]);
        setCreateForm(newCategoryForm());
        setSuccess("Category created.");
      } catch (submitError) {
        setError(submitError instanceof Error ? submitError.message : "Failed to create category.");
      }
    });
  }

  async function uploadCategoryImage(files: FileList | null, mode: "create" | "edit") {
    if (!files || files.length === 0) return;
    const file = files[0];
    const setUploading = mode === "create" ? setUploadingCreateImage : setUploadingEditImage;

    setError(null);
    setSuccess(null);
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch("/api/uploads/image", {
        method: "POST",
        body: formData,
      });
      const body = (await response.json().catch(() => ({}))) as { error?: string; url?: string };
      if (!response.ok || !body.url) {
        throw new Error(body.error ?? `Failed to upload ${file.name}`);
      }

      if (mode === "create") {
        setCreateForm((prev) => ({ ...prev, featuredImageUrl: body.url ?? "" }));
      } else {
        setEditForm((prev) => ({ ...prev, featuredImageUrl: body.url ?? "" }));
      }
      setSuccess("Category image uploaded.");
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "Failed to upload category image.");
    } finally {
      setUploading(false);
    }
  }

  function beginEdit(item: CategoryRow) {
    setEditingId(item.id);
    setEditOriginalImageUrl(item.featuredImageUrl ?? "");
    setEditForm({
      name: item.name,
      slug: item.slug,
      description: item.description ?? "",
      featuredImageUrl: item.featuredImageUrl ?? "",
      isFeatured: item.isFeatured,
      sortOrder: item.sortOrder,
    });
  }

  async function saveEdit(id: string) {
    setError(null);
    setSuccess(null);
    const payload = {
      ...editForm,
      name: editForm.name.trim(),
      slug: (editForm.slug.trim() || slugify(editForm.name)).toLowerCase(),
      description: editForm.description.trim(),
      featuredImageUrl: editForm.featuredImageUrl.trim(),
    };

    if (!payload.name || !payload.slug) {
      setError("Name and slug are required.");
      return;
    }

    startTransition(async () => {
      try {
        const res = await fetch(`/api/admin/categories/${id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const body = (await res.json().catch(() => ({}))) as { error?: string; item?: CategoryRow };
        if (!res.ok || !body.item) throw new Error(body.error ?? "Failed to update category.");

        setItems((prev) =>
          prev.map((row) =>
            row.id === id
              ? {
                  ...row,
                  ...body.item,
                  _count: row._count,
                }
              : row,
          ),
        );
        setEditingId(null);
        setSuccess("Category updated.");
      } catch (submitError) {
        setError(submitError instanceof Error ? submitError.message : "Failed to update category.");
      }
    });
  }

  async function removeCategory(id: string) {
    const ok = window.confirm("Delete this category? Products assigned to this category will block deletion.");
    if (!ok) return;
    setError(null);
    setSuccess(null);

    startTransition(async () => {
      try {
        const res = await fetch(`/api/admin/categories/${id}`, { method: "DELETE" });
        if (!res.ok && res.status !== 204) {
          const body = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(body.error ?? "Failed to delete category.");
        }
        setItems((prev) => prev.filter((row) => row.id !== id));
        setSuccess("Category deleted.");
      } catch (submitError) {
        setError(submitError instanceof Error ? submitError.message : "Failed to delete category.");
      }
    });
  }

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-zinc-200 p-4">
        <h2 className="text-lg font-semibold">Add Category</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <input
            className="rounded-md border border-zinc-300 px-3 py-2"
            placeholder="Category name"
            value={createForm.name}
            onChange={(e) => setCreateForm((prev) => ({ ...prev, name: e.target.value }))}
          />
          <input
            className="rounded-md border border-zinc-300 px-3 py-2"
            placeholder="Slug (auto if empty)"
            value={createForm.slug}
            onChange={(e) => setCreateForm((prev) => ({ ...prev, slug: e.target.value }))}
          />
          <input
            className="rounded-md border border-zinc-300 px-3 py-2 sm:col-span-2"
            placeholder="Featured image URL"
            value={createForm.featuredImageUrl}
            onChange={(e) => setCreateForm((prev) => ({ ...prev, featuredImageUrl: e.target.value }))}
          />
          <div className="sm:col-span-2">
            <input
              type="file"
              accept="image/png,image/jpeg,image/jpg"
              className="w-full rounded-md border border-zinc-300 px-3 py-2 text-sm"
              onChange={(e) => void uploadCategoryImage(e.target.files, "create")}
            />
            {uploadingCreateImage && <p className="mt-1 text-xs text-zinc-600">Uploading image...</p>}
            <div className="mt-2 flex items-start gap-3 rounded-md border border-zinc-200 bg-zinc-50 p-2">
              <div className="h-16 w-16 overflow-hidden rounded-full border border-zinc-300 bg-white">
                {createForm.featuredImageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={createForm.featuredImageUrl} alt="Category preview" className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-[10px] text-zinc-500">No image</div>
                )}
              </div>
              <div className="flex flex-1 flex-wrap gap-2">
                <button
                  type="button"
                  className="rounded-md border border-zinc-300 px-2 py-1 text-xs"
                  onClick={() => setCreateForm((prev) => ({ ...prev, featuredImageUrl: "" }))}
                >
                  Remove Image
                </button>
                <button
                  type="button"
                  className="rounded-md border border-zinc-300 px-2 py-1 text-xs"
                  onClick={() => setCreateForm((prev) => ({ ...prev, featuredImageUrl: "" }))}
                >
                  Reset
                </button>
              </div>
            </div>
          </div>
          <textarea
            rows={2}
            className="rounded-md border border-zinc-300 px-3 py-2 sm:col-span-2"
            placeholder="Description (optional)"
            value={createForm.description}
            onChange={(e) => setCreateForm((prev) => ({ ...prev, description: e.target.value }))}
          />
          <input
            type="number"
            className="rounded-md border border-zinc-300 px-3 py-2"
            placeholder="Sort order"
            value={createForm.sortOrder}
            onChange={(e) => setCreateForm((prev) => ({ ...prev, sortOrder: Number(e.target.value) || 0 }))}
          />
          <label className="inline-flex items-center gap-2 rounded-md border border-zinc-300 px-3 py-2">
            <input
              type="checkbox"
              checked={createForm.isFeatured}
              onChange={(e) => setCreateForm((prev) => ({ ...prev, isFeatured: e.target.checked }))}
            />
            <span className="text-sm">Show in featured category slider</span>
          </label>
        </div>
        <button
          type="button"
          disabled={pending}
          onClick={() => void createCategory()}
          className="mt-3 rounded-md bg-black px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
        >
          {pending ? "Saving..." : "Create Category"}
        </button>
      </section>

      {error && <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      {success && <p className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{success}</p>}

      <section className="grid gap-4 sm:grid-cols-2">
        {sortedItems.map((item) => {
          const inEdit = editingId === item.id;
          return (
            <article key={item.id} className="rounded-xl border border-zinc-200 p-4">
              {!inEdit ? (
                <>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs uppercase tracking-wide text-zinc-500">/{item.slug}</p>
                      <h2 className="mt-1 text-lg font-semibold">{item.name}</h2>
                    </div>
                    <span className="rounded-full border border-zinc-300 px-2 py-1 text-xs">
                      Order {item.sortOrder}
                    </span>
                  </div>
                  {item.featuredImageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={item.featuredImageUrl} alt={item.name} className="mt-3 h-24 w-24 rounded-full border-2 border-zinc-200 object-cover" />
                  ) : (
                    <div className="mt-3 flex h-24 w-24 items-center justify-center rounded-full border-2 border-dashed border-zinc-300 text-xs text-zinc-500">
                      No image
                    </div>
                  )}
                  <p className="mt-3 text-sm text-zinc-600">{item.description || "No description."}</p>
                  <p className="mt-2 text-xs text-zinc-500">{item._count.products} products</p>
                  <p className="mt-1 text-xs text-zinc-500">{item.isFeatured ? "Featured slider: ON" : "Featured slider: OFF"}</p>
                  <div className="mt-3 flex gap-2">
                    <button type="button" onClick={() => beginEdit(item)} className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm">
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => void removeCategory(item.id)}
                      className="rounded-md border border-red-300 px-3 py-1.5 text-sm text-red-600"
                    >
                      Delete
                    </button>
                  </div>
                </>
              ) : (
                <div className="space-y-2">
                  <input
                    className="w-full rounded-md border border-zinc-300 px-3 py-2"
                    value={editForm.name}
                    onChange={(e) => setEditForm((prev) => ({ ...prev, name: e.target.value }))}
                  />
                  <input
                    className="w-full rounded-md border border-zinc-300 px-3 py-2"
                    value={editForm.slug}
                    onChange={(e) => setEditForm((prev) => ({ ...prev, slug: e.target.value }))}
                  />
                  <input
                    className="w-full rounded-md border border-zinc-300 px-3 py-2"
                    value={editForm.featuredImageUrl}
                    onChange={(e) => setEditForm((prev) => ({ ...prev, featuredImageUrl: e.target.value }))}
                    placeholder="Featured image URL"
                  />
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/jpg"
                    className="w-full rounded-md border border-zinc-300 px-3 py-2 text-sm"
                    onChange={(e) => void uploadCategoryImage(e.target.files, "edit")}
                  />
                  {uploadingEditImage && <p className="text-xs text-zinc-600">Uploading image...</p>}
                  <div className="flex items-start gap-3 rounded-md border border-zinc-200 bg-zinc-50 p-2">
                    <div className="h-16 w-16 overflow-hidden rounded-full border border-zinc-300 bg-white">
                      {editForm.featuredImageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={editForm.featuredImageUrl} alt="Category preview" className="h-full w-full object-cover" />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-[10px] text-zinc-500">No image</div>
                      )}
                    </div>
                    <div className="flex flex-1 flex-wrap gap-2">
                      <button
                        type="button"
                        className="rounded-md border border-zinc-300 px-2 py-1 text-xs"
                        onClick={() => setEditForm((prev) => ({ ...prev, featuredImageUrl: "" }))}
                      >
                        Remove Image
                      </button>
                      <button
                        type="button"
                        className="rounded-md border border-zinc-300 px-2 py-1 text-xs"
                        onClick={() => setEditForm((prev) => ({ ...prev, featuredImageUrl: editOriginalImageUrl }))}
                      >
                        Reset
                      </button>
                    </div>
                  </div>
                  <textarea
                    rows={2}
                    className="w-full rounded-md border border-zinc-300 px-3 py-2"
                    value={editForm.description}
                    onChange={(e) => setEditForm((prev) => ({ ...prev, description: e.target.value }))}
                  />
                  <input
                    type="number"
                    className="w-full rounded-md border border-zinc-300 px-3 py-2"
                    value={editForm.sortOrder}
                    onChange={(e) => setEditForm((prev) => ({ ...prev, sortOrder: Number(e.target.value) || 0 }))}
                  />
                  <label className="inline-flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={editForm.isFeatured}
                      onChange={(e) => setEditForm((prev) => ({ ...prev, isFeatured: e.target.checked }))}
                    />
                    Show in featured slider
                  </label>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => void saveEdit(item.id)}
                      className="rounded-md bg-black px-3 py-1.5 text-sm text-white disabled:opacity-60"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </article>
          );
        })}
      </section>
    </div>
  );
}
