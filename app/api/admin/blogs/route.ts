import { NextRequest, NextResponse } from "next/server";
import { createBlog, listBlogs, type BlogStatus } from "@/src/lib/blogs";
import { requireAdmin } from "@/src/lib/auth/role-guard";

function normalizeStatus(value: unknown): BlogStatus {
  const raw = String(value ?? "DRAFT").toUpperCase();
  if (raw === "PUBLISHED" || raw === "ARCHIVED") return raw;
  return "DRAFT";
}

export async function GET(request: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.message }, { status: auth.status });
  }

  try {
    const url = new URL(request.url);
    const q = url.searchParams.get("q")?.trim() ?? "";
    const statusParam = url.searchParams.get("status")?.toUpperCase();
    const status =
      statusParam === "DRAFT" || statusParam === "PUBLISHED" || statusParam === "ARCHIVED"
        ? (statusParam as BlogStatus)
        : undefined;

    const items = await listBlogs({ includeContent: false, q, status });
    return NextResponse.json({ items });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load blogs.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.message }, { status: auth.status });
  }

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const title = String(body.title ?? "").trim();
    const slug = String(body.slug ?? "").trim().toLowerCase();
    const content = String(body.content ?? "").trim();

    if (!title || !slug || !content) {
      return NextResponse.json(
        { error: "Title, slug, and content are required." },
        { status: 400 },
      );
    }

    const status = normalizeStatus(body.status);
    const publishedAt =
      status === "PUBLISHED"
        ? body.publishedAt
          ? new Date(String(body.publishedAt))
          : new Date()
        : null;

    const item = await createBlog({
      title,
      slug,
      content,
      excerpt: String(body.excerpt ?? "").trim() || null,
      coverImageUrl: String(body.coverImageUrl ?? "").trim() || null,
      authorName: String(body.authorName ?? "").trim() || null,
      category: String(body.category ?? "").trim() || null,
      tags:
        typeof body.tags === "string"
          ? body.tags.split(",").map((entry) => entry.trim()).filter(Boolean)
          : [],
      isFeatured: Boolean(body.isFeatured),
      seoTitle: String(body.seoTitle ?? "").trim() || null,
      seoDescription: String(body.seoDescription ?? "").trim() || null,
      status,
      publishedAt,
    });

    return NextResponse.json({ item }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to create blog.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
