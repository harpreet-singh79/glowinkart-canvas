import Link from "next/link";
import { BlogEditorForm } from "@/src/components/admin/blog-editor-form";

export default function AdminNewBlogPage() {
  return (
    <main className="mx-auto w-full max-w-5xl px-6 py-12">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Create Blog Post</h1>
          <p className="mt-1 text-zinc-600">Write a new article and publish it to the storefront.</p>
        </div>
        <Link href="/admin/blogs" className="rounded-md border border-zinc-300 px-3 py-2 text-sm">
          Back to Blogs
        </Link>
      </div>

      <BlogEditorForm />
    </main>
  );
}
