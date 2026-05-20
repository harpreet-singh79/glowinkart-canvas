import Link from "next/link";
import { prisma } from "@/src/lib/db/prisma";
import { asNumber } from "@/src/lib/utils/money";
import { AdminProductsTable } from "@/src/components/admin/admin-products-table";

type ProductRow = {
  id: string;
  title: string;
  category: { name: string };
  productType: string;
  customizationType: string;
  basePrice: number;
  status: string;
  isFeatured: boolean;
  variants: { price: number }[];
};

export default async function AdminProductsPage() {
  const items = await prisma.product.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      category: true,
      variants: {
        where: { isActive: true },
        orderBy: { isDefault: "desc" },
        take: 1,
      },
    },
  });

  return (
    <main className="mx-auto w-full max-w-6xl px-6 py-12">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Admin Products</h1>
          <p className="mt-1 text-zinc-600">Review your catalog and product statuses.</p>
        </div>
        <div className="flex gap-2">
          <Link href="/admin/products/new" className="rounded-md bg-black px-3 py-2 text-sm text-white">
            New Product
          </Link>
          <Link href="/products" className="rounded-md border border-zinc-300 px-3 py-2 text-sm">
            Open Store
          </Link>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-zinc-200">
        <AdminProductsTable
          items={items.map((item: ProductRow) => ({
            id: item.id,
            title: item.title,
            categoryName: item.category.name,
            productType: item.productType,
            customizationType: item.customizationType,
            price: asNumber(item.variants[0]?.price ?? item.basePrice),
            status: item.status,
            isFeatured: item.isFeatured,
          }))}
        />
      </div>
    </main>
  );
}
