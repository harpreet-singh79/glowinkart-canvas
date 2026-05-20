import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/src/lib/db/prisma";
import { asNumber } from "@/src/lib/utils/money";
import { ProductBuilderForm } from "@/src/components/admin/product-builder-form";

type Props = {
  params: Promise<{ id: string }>;
};

export default async function AdminEditProductPage({ params }: Props) {
  const { id } = await params;
  const [item, categories] = await Promise.all([
    prisma.product.findUnique({
      where: { id },
      include: {
        images: { orderBy: { sortOrder: "asc" } },
        variants: { orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }] },
      },
    }),
    prisma.category.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true, slug: true },
    }),
  ]);

  if (!item) notFound();

  return (
    <main className="mx-auto w-full max-w-6xl px-6 py-12">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Edit Product</h1>
          <p className="mt-1 text-zinc-600">Use the full builder to edit attributes, pricing, variants, and customization config.</p>
        </div>
        <Link href="/admin/products" className="rounded-md border border-zinc-300 px-3 py-2 text-sm">
          Back to Products
        </Link>
      </div>

      <ProductBuilderForm
        mode="edit"
        categories={categories}
        initialData={{
          id: item.id,
          title: item.title,
          slug: item.slug,
          description: item.description ?? "",
          categoryId: item.categoryId,
          productType: item.productType,
          customizationType: item.customizationType,
          status: item.status,
          isFeatured: item.isFeatured,
          basePrice: asNumber(item.basePrice),
          compareAtPrice: item.compareAtPrice == null ? null : asNumber(item.compareAtPrice),
          imageGallery: item.images.map((image: { url: string; alt: string | null; publicId: string | null }) => ({
            url: image.url,
            alt: image.alt ?? undefined,
            publicId: image.publicId ?? undefined,
          })),
          customizationConfig:
            item.customizationConfig && typeof item.customizationConfig === "object"
              ? (item.customizationConfig as Record<string, unknown>)
              : {},
          variants: item.variants.map((variant: { sku: string; title: string; options: unknown; price: number; stock: number; isDefault: boolean }) => ({
            sku: variant.sku,
            title: variant.title,
            options:
              variant.options && typeof variant.options === "object"
                ? (variant.options as Record<string, string>)
                : {},
            price: asNumber(variant.price),
            stock: variant.stock,
            isDefault: variant.isDefault,
          })),
        }}
      />
    </main>
  );
}
