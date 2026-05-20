"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RichTextEditor } from "@/src/components/admin/rich-text-editor";

type BlogStatus = "DRAFT" | "PUBLISHED" | "ARCHIVED";

type BlogInitialData = {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  coverImageUrl: string;
  authorName: string;
  category: string;
  tags: string;
  isFeatured: boolean;
  seoTitle: string;
  seoDescription: string;
  status: BlogStatus;
  publishedAt: string;
};

type Props = {
  mode?: "create" | "edit";
  initialData?: BlogInitialData;
};

function slugify(text: string) {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

export function BlogEditorForm({ mode = "create", initialData }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [title, setTitle] = useState(initialData?.title ?? "");
  const [slug, setSlug] = useState(initialData?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(initialData?.slug));
  const [excerpt, setExcerpt] = useState(initialData?.excerpt ?? "");
  const [content, setContent] = useState(initialData?.content ?? "");
  const [coverImageUrl, setCoverImageUrl] = useState(initialData?.coverImageUrl ?? "");
  const [authorName, setAuthorName] = useState(initialData?.authorName ?? "");
  const [category, setCategory] = useState(initialData?.category ?? "");
  const [tags, setTags] = useState(initialData?.tags ?? "");
  const [isFeatured, setIsFeatured] = useState(initialData?.isFeatured ?? false);
  const [seoTitle, setSeoTitle] = useState(initialData?.seoTitle ?? "");
  const [seoDescription, setSeoDescription] = useState(initialData?.seoDescription ?? "");
  const [status, setStatus] = useState<BlogStatus>(initialData?.status ?? "DRAFT");
  const [publishedAt, setPublishedAt] = useState(initialData?.publishedAt ?? "");
  const endpoint = useMemo(
    () => (mode === "edit" && initialData ? `/api/admin/blogs/${initialData.id}` : "/api/admin/blogs"),
    [initialData, mode],
  );

  async function uploadCover(file: File) {
    const formData = new FormData();
    formData.append("file", file);
    const res = await fetch("/api/uploads/image", {
      method: "POST",
      body: formData,
    });
    const body = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
    if (!res.ok || !body.url) {
      throw new Error(body.error ?? "Image upload failed.");
    }
    return body.url;
  }

  async function onCoverFileChange(fileList: FileList | null) {
    const file = fileList?.[0];
    if (!file) return;
    setError(null);
    setSuccess(null);
    startTransition(async () => {
      try {
        const url = await uploadCover(file);
        setCoverImageUrl(url);
        setSuccess("Cover image uploaded.");
      } catch (uploadError) {
        setError(uploadError instanceof Error ? uploadError.message : "Cover upload failed.");
      }
    });
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    const payload = {
      title: title.trim(),
      slug: slug.trim().toLowerCase(),
      excerpt: excerpt.trim(),
      content,
      coverImageUrl: coverImageUrl.trim(),
      authorName: authorName.trim(),
      category: category.trim(),
      tags: tags.trim(),
      isFeatured,
      seoTitle: seoTitle.trim(),
      seoDescription: seoDescription.trim(),
      status,
      publishedAt: publishedAt || undefined,
    };

    startTransition(async () => {
      try {
        const res = await fetch(endpoint, {
          method: mode === "edit" ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const body = (await res.json().catch(() => ({}))) as { error?: string; item?: { id: string } };
        if (!res.ok) {
          throw new Error(body.error ?? "Failed to save blog.");
        }

        setSuccess(mode === "edit" ? "Blog updated." : "Blog created.");
        if (mode === "create" && body.item?.id) {
          router.push(`/admin/blogs/${body.item.id}/edit`);
        }
        router.refresh();
      } catch (saveError) {
        setError(saveError instanceof Error ? saveError.message : "Failed to save blog.");
      }
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5 rounded-xl border border-zinc-200 p-5">
      <div className="grid gap-4 md:grid-cols-2">
        <label className="block">
          <span className="mb-1 block text-sm font-medium">Title</span>
          <input
            className="w-full rounded-md border border-zinc-300 px-3 py-2"
            value={title}
            onChange={(event) => {
              const next = event.target.value;
              setTitle(next);
              if (!slugTouched) setSlug(slugify(next));
            }}
            required
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium">Slug</span>
          <input
            className="w-full rounded-md border border-zinc-300 px-3 py-2"
            value={slug}
            onChange={(event) => {
              setSlugTouched(true);
              setSlug(slugify(event.target.value));
            }}
            required
          />
        </label>
      </div>

      <label className="block">
        <span className="mb-1 block text-sm font-medium">Excerpt</span>
        <textarea
          className="w-full rounded-md border border-zinc-300 px-3 py-2"
          rows={3}
          value={excerpt}
          onChange={(event) => setExcerpt(event.target.value)}
          placeholder="Short summary shown on the blogs grid page."
        />
      </label>

      <div>
        <span className="mb-1 block text-sm font-medium">Content</span>
        <RichTextEditor value={content} onChange={setContent} />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <label className="block">
          <span className="mb-1 block text-sm font-medium">SEO Title</span>
          <input
            className="w-full rounded-md border border-zinc-300 px-3 py-2"
            value={seoTitle}
            onChange={(event) => setSeoTitle(event.target.value)}
            placeholder="Optional override for browser title"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium">SEO Description</span>
          <input
            className="w-full rounded-md border border-zinc-300 px-3 py-2"
            value={seoDescription}
            onChange={(event) => setSeoDescription(event.target.value)}
            placeholder="Optional meta description for search results"
          />
        </label>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <label className="block">
          <span className="mb-1 block text-sm font-medium">Cover Image URL</span>
          <input
            className="w-full rounded-md border border-zinc-300 px-3 py-2"
            value={coverImageUrl}
            onChange={(event) => setCoverImageUrl(event.target.value)}
            placeholder="https://..."
          />
          <input
            type="file"
            accept="image/*"
            className="mt-2 w-full rounded-md border border-zinc-300 px-3 py-2 text-sm"
            onChange={(event) => void onCoverFileChange(event.target.files)}
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium">Author Name</span>
          <input
            className="w-full rounded-md border border-zinc-300 px-3 py-2"
            value={authorName}
            onChange={(event) => setAuthorName(event.target.value)}
            placeholder="Team GlowinKart"
          />
        </label>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <label className="block">
          <span className="mb-1 block text-sm font-medium">Category</span>
          <input
            className="w-full rounded-md border border-zinc-300 px-3 py-2"
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            placeholder="Design Tips"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium">Tags (comma separated)</span>
          <input
            className="w-full rounded-md border border-zinc-300 px-3 py-2"
            value={tags}
            onChange={(event) => setTags(event.target.value)}
            placeholder="neon, canvas, studio"
          />
        </label>
      </div>

      <label className="inline-flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={isFeatured}
          onChange={(event) => setIsFeatured(event.target.checked)}
        />
        Feature on homepage
      </label>

      <div className="grid gap-4 md:grid-cols-2">
        <label className="block">
          <span className="mb-1 block text-sm font-medium">Status</span>
          <select
            className="w-full rounded-md border border-zinc-300 px-3 py-2"
            value={status}
            onChange={(event) => setStatus(event.target.value as BlogStatus)}
          >
            <option value="DRAFT">DRAFT</option>
            <option value="PUBLISHED">PUBLISHED</option>
            <option value="ARCHIVED">ARCHIVED</option>
          </select>
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium">Publish Date (optional)</span>
          <input
            type="datetime-local"
            className="w-full rounded-md border border-zinc-300 px-3 py-2"
            value={publishedAt}
            onChange={(event) => setPublishedAt(event.target.value)}
          />
        </label>
      </div>

      {error && <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      {success && <p className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{success}</p>}

      <button
        type="submit"
        disabled={pending}
        className="rounded-md bg-black px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
      >
        {pending ? "Saving..." : mode === "edit" ? "Save Blog" : "Create Blog"}
      </button>
    </form>
  );
}
