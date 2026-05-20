import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/src/lib/db/prisma";
import { requireAdmin } from "@/src/lib/auth/role-guard";

type Context = {
  params: Promise<{ id: string }>;
};

async function uniqueSlug(base: string) {
  let counter = 1;
  let candidate = `${base}-copy`;
  while (true) {
    const exists = await prisma.product.findUnique({ where: { slug: candidate }, select: { id: true } });
    if (!exists) return candidate;
    counter += 1;
    candidate = `${base}-copy-${counter}`;
  }
}

function uniqueSku(base: string, suffix: string) {
  return `${base}-${suffix}`.slice(0, 80);
}

export async function POST(_request: NextRequest, context: Context) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.message }, { status: auth.status });
  }

  try {
    const { id } = await context.params;
    const product = await prisma.product.findUnique({
      where: { id },
      include: {
        images: { orderBy: { sortOrder: "asc" } },
        variants: { orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }] },
      },
    });

    if (!product) {
      return NextResponse.json({ error: "Product not found." }, { status: 404 });
    }

    const slug = await uniqueSlug(product.slug);
    const suffix = `COPY${Date.now().toString().slice(-6)}`;
    const sourceImages = product.images;
    const sourceVariants = product.variants;
    const clonedImages: Array<{
      url: string;
      publicId?: string;
      alt?: string;
      sortOrder: number;
    }> = sourceImages.map((image: (typeof sourceImages)[number]) => ({
      url: image.url,
      publicId: image.publicId ?? undefined,
      alt: image.alt ?? undefined,
      sortOrder: image.sortOrder,
    }));

    const created = await prisma.product.create({
      data: {
        categoryId: product.categoryId,
        title: `${product.title} (Copy)`,
        slug,
        description: product.description,
        productType: product.productType,
        customizationType: product.customizationType,
        customizationConfig:
          product.customizationConfig && typeof product.customizationConfig === "object"
            ? (product.customizationConfig as never)
            : undefined,
        basePrice: product.basePrice,
        compareAtPrice: product.compareAtPrice,
        status: "DRAFT",
        isFeatured: false,
        seoTitle: product.seoTitle,
        seoDescription: product.seoDescription,
        images: clonedImages.length
          ? {
              create: clonedImages,
            }
          : undefined,
        variants: sourceVariants.length
          ? {
              create: sourceVariants.map((variant: (typeof sourceVariants)[number], index: number) => ({
                sku: uniqueSku(variant.sku, `${suffix}-${index + 1}`),
                title: variant.title,
                options:
                  variant.options && typeof variant.options === "object"
                    ? (variant.options as never)
                    : ({} as never),
                price: variant.price,
                compareAtPrice: variant.compareAtPrice,
                stock: variant.stock,
                isDefault: index === 0,
                isActive: variant.isActive,
              })),
            }
          : undefined,
      },
      include: {
        images: { orderBy: { sortOrder: "asc" } },
        variants: { orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }] },
      },
    });

    return NextResponse.json({ item: created }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to duplicate product.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
