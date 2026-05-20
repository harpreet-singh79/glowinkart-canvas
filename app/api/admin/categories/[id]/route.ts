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

type Context = {
  params: Promise<{ id: string }>;
};

export async function PATCH(request: Request, context: Context) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.message }, { status: auth.status });
  }

  try {
    const { id } = await context.params;
    const body = (await request.json()) as {
      name?: string;
      slug?: string;
      description?: string | null;
      featuredImageUrl?: string | null;
      isFeatured?: boolean;
      sortOrder?: number;
    };

    let item: Awaited<ReturnType<typeof prisma.category.update>>;
    try {
      item = await prisma.category.update({
        where: { id },
        data: {
          name: body.name?.trim(),
          slug: body.slug ? normalizeSlug(body.slug) : undefined,
          description: body.description === null ? null : body.description?.trim(),
          featuredImageUrl:
            body.featuredImageUrl === null
              ? null
              : typeof body.featuredImageUrl === "string"
                ? body.featuredImageUrl.trim() || null
                : undefined,
          isFeatured: typeof body.isFeatured === "boolean" ? body.isFeatured : undefined,
          sortOrder: typeof body.sortOrder === "number" && Number.isFinite(body.sortOrder) ? Math.trunc(body.sortOrder) : undefined,
        },
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      const missingNewFields =
        message.includes("Unknown argument `featuredImageUrl`") ||
        message.includes("Unknown argument `isFeatured`") ||
        message.includes("Unknown argument `sortOrder`");

      if (!missingNewFields) throw error;

      item = await prisma.category.update({
        where: { id },
        data: {
          name: body.name?.trim(),
          slug: body.slug ? normalizeSlug(body.slug) : undefined,
          description: body.description === null ? null : body.description?.trim(),
        },
      });
    }

    return NextResponse.json({ item });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update category.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(_: Request, context: Context) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.message }, { status: auth.status });
  }

  try {
    const { id } = await context.params;
    await prisma.category.delete({ where: { id } });
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to delete category.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}




