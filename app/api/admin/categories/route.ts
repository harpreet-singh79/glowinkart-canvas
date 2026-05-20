import { NextResponse } from "next/server";
import { requireAdmin } from "@/src/lib/auth/role-guard";
import { prisma } from "@/src/lib/db/prisma";

function normalizeSlug(input: string) {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.message }, { status: auth.status });
  }

  try {
    const items = await prisma.category.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      include: {
        _count: {
          select: { products: true },
        },
      },
    });

    return NextResponse.json({ items });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to fetch categories.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.message }, { status: auth.status });
  }

  try {
    const body = (await request.json()) as {
      name?: string;
      slug?: string;
      description?: string;
      featuredImageUrl?: string;
      isFeatured?: boolean;
      sortOrder?: number;
    };
    const name = (body.name ?? "").trim();
    const slug = normalizeSlug(body.slug ?? body.name ?? "");
    const description = body.description?.trim();
    const featuredImageUrl = body.featuredImageUrl?.trim();
    const isFeatured = Boolean(body.isFeatured);
    const sortOrder = Number.isFinite(body.sortOrder) ? Math.trunc(Number(body.sortOrder)) : 0;

    if (!name || !slug) {
      return NextResponse.json({ error: "name and slug are required." }, { status: 400 });
    }

    let item: Awaited<ReturnType<typeof prisma.category.create>>;
    try {
      item = await prisma.category.create({
        data: {
          name,
          slug,
          description: description || undefined,
          featuredImageUrl: featuredImageUrl || undefined,
          isFeatured,
          sortOrder,
        },
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      const missingNewFields =
        message.includes("Unknown argument `featuredImageUrl`") ||
        message.includes("Unknown argument `isFeatured`") ||
        message.includes("Unknown argument `sortOrder`");

      if (!missingNewFields) throw error;

      item = await prisma.category.create({
        data: {
          name,
          slug,
          description: description || undefined,
        },
      });
    }

    return NextResponse.json({ item }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to create category.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}




