import { prisma } from "@/src/lib/db/prisma";
import { CategoryManager } from "@/src/components/admin/category-manager";

type CategoryRow = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  featuredImageUrl: string | null;
  isFeatured: boolean;
  sortOrder: number;
  _count: {
    products: number;
  };
};

export default async function AdminCategoriesPage() {
  const items = await (async () => {
    try {
      return await prisma.category.findMany({
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
        include: {
          _count: {
            select: { products: true },
          },
        },
      });
    } catch {
      const legacyItems = await prisma.category.findMany({
        orderBy: { name: "asc" },
        include: {
          _count: {
            select: { products: true },
          },
        },
      });

      return legacyItems.map((item) => ({
        ...item,
        featuredImageUrl: null,
        isFeatured: false,
        sortOrder: 0,
      }));
    }
  })();

  return (
    <main className="mx-auto w-full max-w-6xl px-6 py-12">
      <h1 className="text-2xl font-semibold">Admin Categories</h1>
      <p className="mt-2 text-zinc-600">Manage name, featured image, and category slider visibility.</p>
      <div className="mt-6">
        <CategoryManager initialItems={items as CategoryRow[]} />
      </div>
    </main>
  );
}
