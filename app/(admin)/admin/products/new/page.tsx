import Link from "next/link";
import { prisma } from "@/src/lib/db/prisma";
import { ProductBuilderForm } from "@/src/components/admin/product-builder-form";

export default async function AdminNewProductPage() {
  const categories = await prisma.category.findMany({
    orderBy: { name: "asc" },
    select: { id: true, name: true, slug: true },
  });

  return (
    <main className="mx-auto w-full max-w-6xl px-6 py-12">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Create Product</h1>
          <p className="mt-1 text-zinc-600">Build products with variant matrix, price deltas, and customization config.</p>
        </div>
        <Link href="/admin/products" className="rounded-md border border-zinc-300 px-3 py-2 text-sm">
          Back to Products
        </Link>
      </div>

      {categories.length === 0 ? (
        <div className="rounded-lg border border-dashed border-zinc-300 p-6 text-zinc-600">
          No categories found. Create a category first from admin categories.
        </div>
      ) : (
        <ProductBuilderForm categories={categories} />
      )}
    </main>
  );
}
