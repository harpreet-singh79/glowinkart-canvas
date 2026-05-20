import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/src/lib/db/prisma";
import { requireAdmin } from "@/src/lib/auth/role-guard";
import { parseProductCreateInput } from "@/src/lib/validations/product";

const PRODUCT_STATUSES = ["DRAFT", "ACTIVE", "ARCHIVED"] as const;

export async function GET(request: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.message }, { status: auth.status });
  }

  try {
    const url = new URL(request.url);
    const statusParam = url.searchParams.get("status")?.toUpperCase();
    const q = url.searchParams.get("q")?.trim();

    const status = PRODUCT_STATUSES.find((value) => value === statusParam);

    const items = await prisma.product.findMany({
      where: {
        ...(status ? { status } : {}),
        ...(q
          ? {
              OR: [
                { title: { contains: q, mode: "insensitive" } },
                { slug: { contains: q, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      orderBy: { createdAt: "desc" },
      include: {
        category: { select: { id: true, name: true, slug: true } },
        images: { orderBy: { sortOrder: "asc" }, take: 1 },
        variants: { where: { isActive: true }, select: { id: true }, take: 1 },
      },
    });

    return NextResponse.json({ items });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to list admin products.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.message }, { status: auth.status });
  }

  try {
    const body = await request.json();
    const input = parseProductCreateInput(body);

    const created = await prisma.product.create({
      data: {
        categoryId: input.categoryId,
        title: input.title,
        slug: input.slug,
        description: input.description,
        productType: input.productType,
        customizationType: input.customizationType ?? "NONE",
        customizationConfig: (input.customizationConfig as never) ?? undefined,
        basePrice: input.basePrice,
        compareAtPrice: input.compareAtPrice ?? undefined,
        status: input.status ?? "DRAFT",
        isFeatured: input.isFeatured ?? false,
        seoTitle: input.seoTitle,
        seoDescription: input.seoDescription,
        images: input.images?.length
          ? {
              create: input.images.map((image) => ({
                url: image.url,
                publicId: image.publicId ?? undefined,
                alt: image.alt ?? undefined,
                sortOrder: image.sortOrder ?? 0,
              })),
            }
          : undefined,
        variants: input.variants?.length
          ? {
              create: input.variants.map((variant) => ({
                sku: variant.sku,
                title: variant.title,
                options: variant.options as never,
                price: variant.price,
                compareAtPrice: variant.compareAtPrice ?? undefined,
                stock: variant.stock ?? 0,
                isDefault: variant.isDefault ?? false,
                isActive: variant.isActive ?? true,
              })),
            }
          : undefined,
      },
      include: {
        category: true,
        images: { orderBy: { sortOrder: "asc" } },
        variants: { orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }] },
      },
    });

    return NextResponse.json({ item: created }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to create product.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
