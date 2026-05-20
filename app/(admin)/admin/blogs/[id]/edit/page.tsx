import Link from "next/link";
import { notFound } from "next/navigation";
import { getBlogById } from "@/src/lib/blogs";
import { BlogEditorForm } from "@/src/components/admin/blog-editor-form";

type Props = {
  params: Promise<{ id: string }>;
};

export default async function AdminEditBlogPage({ params }: Props) {
  const { id } = await params;
  const item = await getBlogById(id);
  if (!item) {
    notFound();
  }

  return (
    <main className="mx-auto w-full max-w-5xl px-6 py-12">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Edit Blog Post</h1>
          <p className="mt-1 text-zinc-600">Update the story, SEO metadata, and publish status.</p>
        </div>
        <Link href="/admin/blogs" className="rounded-md border border-zinc-300 px-3 py-2 text-sm">
          Back to Blogs
        </Link>
      </div>

      <BlogEditorForm
        mode="edit"
        initialData={{
          id: item.id,
          title: item.title,
          slug: item.slug,
          excerpt: item.excerpt ?? "",
          content: item.content,
          coverImageUrl: item.coverImageUrl ?? "",
          authorName: item.authorName ?? "",
          category: item.category ?? "",
          tags: item.tags.join(", "),
          isFeatured: item.isFeatured,
          seoTitle: item.seoTitle ?? "",
          seoDescription: item.seoDescription ?? "",
          status: item.status,
          publishedAt: item.publishedAt ? item.publishedAt.toISOString().slice(0, 16) : "",
        }}
      />
    </main>
  );
}
