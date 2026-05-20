import Link from "next/link";
import type { BlogPost } from "@/src/lib/blogs";
import { listBlogs } from "@/src/lib/blogs";
import { AdminBlogsTable } from "@/src/components/admin/admin-blogs-table";

export default async function AdminBlogsPage() {
  const items = await listBlogs({ includeContent: false });

  return (
    <main className="mx-auto w-full max-w-6xl px-6 py-12">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Admin Blogs</h1>
          <p className="mt-1 text-zinc-600">Create and publish blog stories for your storefront.</p>
        </div>
        <div className="flex gap-2">
          <Link href="/admin/blogs/new" className="rounded-md bg-black px-3 py-2 text-sm text-white">
            New Blog
          </Link>
          <Link href="/blogs" className="rounded-md border border-zinc-300 px-3 py-2 text-sm">
            View Blog
          </Link>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-zinc-200">
        <AdminBlogsTable
          items={items.map((item: BlogPost) => ({
            id: item.id,
            title: item.title,
            slug: item.slug,
            status: item.status,
            isFeatured: item.isFeatured,
            authorName: item.authorName,
            publishedAt: item.publishedAt ? item.publishedAt.toISOString() : null,
            createdAt: item.createdAt.toISOString(),
          }))}
        />
      </div>
    </main>
  );
}
