import { NextRequest, NextResponse } from "next/server";
import { deleteBlog, getBlogById, updateBlog, type BlogStatus } from "@/src/lib/blogs";
import { requireAdmin } from "@/src/lib/auth/role-guard";

type Context = {
  params: Promise<{ id: string }>;
};

function normalizeStatus(value: unknown): BlogStatus | undefined {
  const raw = String(value ?? "").toUpperCase();
  if (raw === "DRAFT" || raw === "PUBLISHED" || raw === "ARCHIVED") {
    return raw;
  }
  return undefined;
}

export async function GET(_: NextRequest, context: Context) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.message }, { status: auth.status });
  }

  try {
    const { id } = await context.params;
    const item = await getBlogById(id);
    if (!item) {
      return NextResponse.json({ error: "Blog not found." }, { status: 404 });
    }
    return NextResponse.json({ item });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load blog.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest, context: Context) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.message }, { status: auth.status });
  }

  try {
    const { id } = await context.params;
    const body = (await request.json()) as Record<string, unknown>;
    const status = normalizeStatus(body.status);
    const publishedAt =
      status === "PUBLISHED"
        ? body.publishedAt
          ? new Date(String(body.publishedAt))
          : new Date()
        : undefined;

    const item = await updateBlog(id, {
      title: typeof body.title === "string" ? body.title.trim() : undefined,
      slug: typeof body.slug === "string" ? body.slug.trim().toLowerCase() : undefined,
      excerpt: typeof body.excerpt === "string" ? body.excerpt.trim() || null : undefined,
      content: typeof body.content === "string" ? body.content : undefined,
      coverImageUrl:
        typeof body.coverImageUrl === "string" ? body.coverImageUrl.trim() || null : undefined,
      authorName: typeof body.authorName === "string" ? body.authorName.trim() || null : undefined,
      category: typeof body.category === "string" ? body.category.trim() || null : undefined,
      tags:
        typeof body.tags === "string"
          ? body.tags.split(",").map((entry) => entry.trim()).filter(Boolean)
          : undefined,
      isFeatured: typeof body.isFeatured === "boolean" ? body.isFeatured : undefined,
      seoTitle: typeof body.seoTitle === "string" ? body.seoTitle.trim() || null : undefined,
      seoDescription:
        typeof body.seoDescription === "string" ? body.seoDescription.trim() || null : undefined,
      status,
      publishedAt,
    });

    if (!item) {
      return NextResponse.json({ error: "Blog not found." }, { status: 404 });
    }

    return NextResponse.json({ item });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update blog.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(_: NextRequest, context: Context) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.message }, { status: auth.status });
  }

  try {
    const { id } = await context.params;
    await deleteBlog(id);
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to delete blog.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
