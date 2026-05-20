import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/src/lib/db/prisma";
import { requireAdmin } from "@/src/lib/auth/role-guard";

const PRODUCT_STATUSES = ["DRAFT", "ACTIVE", "ARCHIVED"] as const;

type Context = {
  params: Promise<{ id: string }>;
};

export async function GET(request: NextRequest, context: Context) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.message }, { status: auth.status });
  }

  try {
    const { id } = await context.params;
    const item = await prisma.product.findUnique({
      where: { id },
      include: {
        category: true,
        images: { orderBy: { sortOrder: "asc" } },
        variants: { orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }] },
      },
    });

    if (!item) {
      return NextResponse.json({ error: "Product not found." }, { status: 404 });
    }

    return NextResponse.json({ item });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to fetch product.";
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
    const data = (await request.json()) as Record<string, unknown>;
    const normalizedStatus = typeof data.status === "string" ? data.status.toUpperCase() : undefined;
    const nextStatus =
      PRODUCT_STATUSES.find((value) => value === normalizedStatus) ?? undefined;

    const updated = await prisma.product.update({
      where: { id },
      data: {
        categoryId: typeof data.categoryId === "string" ? data.categoryId : undefined,
        title: typeof data.title === "string" ? data.title : undefined,
        slug: typeof data.slug === "string" ? data.slug : undefined,
        description: typeof data.description === "string" ? data.description : undefined,
        productType:
          data.productType === "CANVAS" || data.productType === "NEON"
            ? data.productType
            : undefined,
        customizationType:
          data.customizationType === "NONE" || data.customizationType === "CANVAS" || data.customizationType === "NEON"
            ? data.customizationType
            : undefined,
        customizationConfig:
          data.customizationConfig && typeof data.customizationConfig === "object"
            ? (data.customizationConfig as never)
            : undefined,
        basePrice: typeof data.basePrice === "number" ? data.basePrice : undefined,
        compareAtPrice:
          typeof data.compareAtPrice === "number"
            ? data.compareAtPrice
            : data.compareAtPrice === null
              ? null
              : undefined,
        status: nextStatus,
        isFeatured: typeof data.isFeatured === "boolean" ? data.isFeatured : undefined,
        seoTitle: typeof data.seoTitle === "string" ? data.seoTitle : undefined,
        seoDescription: typeof data.seoDescription === "string" ? data.seoDescription : undefined,
        images: Array.isArray(data.images)
          ? {
              deleteMany: {},
              create: data.images
                .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === "object"))
                .map((entry, index) => ({
                  url: typeof entry.url === "string" ? entry.url : "",
                  publicId: typeof entry.publicId === "string" ? entry.publicId : undefined,
                  alt: typeof entry.alt === "string" ? entry.alt : undefined,
                  sortOrder: typeof entry.sortOrder === "number" ? entry.sortOrder : index,
                }))
                .filter((entry) => entry.url.length > 0),
            }
          : undefined,
        variants: Array.isArray(data.variants)
          ? {
              deleteMany: {},
              create: data.variants
                .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === "object"))
                .map((entry, index) => ({
                  sku: typeof entry.sku === "string" ? entry.sku : `SKU-${id}-${index + 1}`,
                  title: typeof entry.title === "string" ? entry.title : `Variant ${index + 1}`,
                  options:
                    entry.options && typeof entry.options === "object"
                      ? (entry.options as never)
                      : ({} as never),
                  price: typeof entry.price === "number" ? entry.price : 0,
                  compareAtPrice: typeof entry.compareAtPrice === "number" ? entry.compareAtPrice : undefined,
                  stock: typeof entry.stock === "number" ? entry.stock : 0,
                  isDefault: typeof entry.isDefault === "boolean" ? entry.isDefault : index === 0,
                  isActive: typeof entry.isActive === "boolean" ? entry.isActive : true,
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

    return NextResponse.json({ item: updated });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update product.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(request: NextRequest, context: Context) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.message }, { status: auth.status });
  }

  try {
    const { id } = await context.params;
    await prisma.product.delete({ where: { id } });
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to delete product.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
