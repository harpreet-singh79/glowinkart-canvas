import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/src/lib/db/prisma";
import { formatMoney } from "@/src/lib/utils/money";
import { SITE_NAME, SITE_TAGLINE, absoluteUrl } from "@/src/lib/seo";

export const revalidate = 300; // Revalidate every 5 minutes

type PageProps = {
  searchParams: Promise<{
    type?: string;
    q?: string;
    category?: string;
    custom?: string;
  }>;
};

export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  const params = await searchParams;
  const type = params.type?.toUpperCase();
  const customOnly = params.custom === "true" || type === "CUSTOM";
  const label = customOnly ? "Custom Products" : type === "CANVAS" ? "Canvas Prints" : type === "NEON" ? "Neon Signs" : "Products";

  return {
    title: `${label} | ${SITE_NAME}`,
    description: `Browse ${label.toLowerCase()} from ${SITE_NAME}. ${SITE_TAGLINE}`,
    alternates: {
      canonical: "/products",
    },
  };
}

function getRatingStats(config: unknown) {
  if (!config || typeof config !== "object" || Array.isArray(config)) {
    return { average: 0, count: 0, stars: "☆☆☆☆☆" };
  }
  const root = config as Record<string, unknown>;
  const fromManual = Array.isArray(root.reviews) ? root.reviews : [];
  const fromApprovedSubmissions = Array.isArray(root.customerReviewSubmissions)
    ? root.customerReviewSubmissions.filter(
        (entry) => entry && typeof entry === "object" && !Array.isArray(entry) && Boolean((entry as Record<string, unknown>).isVisible),
      )
    : [];
  const ratings = [...fromManual, ...fromApprovedSubmissions]
    .map((entry) => {
      if (!entry || typeof entry !== "object" || Array.isArray(entry)) return 0;
      const value = Number((entry as Record<string, unknown>).rating);
      return Number.isFinite(value) ? Math.min(5, Math.max(1, Math.trunc(value))) : 0;
    })
    .filter((value) => value > 0);
  if (ratings.length === 0) return { average: 0, count: 0, stars: "☆☆☆☆☆" };
  const average = Number((ratings.reduce((sum, value) => sum + value, 0) / ratings.length).toFixed(1));
  const filled = Math.max(0, Math.min(5, Math.round(average)));
  return { average, count: ratings.length, stars: `${"★".repeat(filled)}${"☆".repeat(5 - filled)}` };
}

export default async function ProductsPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const type = params.type?.toUpperCase();
  const typeFilter = type === "CANVAS" || type === "NEON" ? type : undefined;

  const q = params.q?.trim();
  const category = params.category?.trim();
  const customOnly = type === "CUSTOM" || params.custom === "true";

  const items = await prisma.product.findMany({
    where: {
      status: "ACTIVE",
      ...(typeFilter ? { productType: typeFilter } : {}),
      ...(customOnly ? { customizationType: { not: "NONE" } } : {}),
      ...(category ? { category: { slug: category } } : {}),
      ...(q
        ? {
            OR: [
              { title: { contains: q, mode: "insensitive" } },
              { description: { contains: q, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    select: {
      id: true,
      title: true,
      slug: true,
      basePrice: true,
      productType: true,
      customizationConfig: true,
      category: {
        select: {
          id: true,
          name: true,
          slug: true,
        },
      },
      images: {
        orderBy: { sortOrder: "asc" },
        take: 1,
        select: {
          url: true,
        },
      },
      variants: {
        where: { isActive: true },
        orderBy: { isDefault: "desc" },
        take: 1,
        select: {
          price: true,
        },
      },
    },
    orderBy: [{ isFeatured: "desc" }, { createdAt: "desc" }],
  });

  return (
    <main className="mx-auto w-full max-w-6xl px-6 py-12">
      <nav aria-label="Breadcrumb" className="mb-4 text-xs text-zinc-500">
        <ol className="flex flex-wrap items-center gap-2">
          <li>
            <Link href="/" className="hover:text-[var(--brand-pink)]">
              Home
            </Link>
          </li>
          <li>/</li>
          <li className="text-zinc-300">Products</li>
        </ol>
      </nav>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "ItemList",
            itemListElement: items.map((item: (typeof items)[number], index: number) => ({
              "@type": "ListItem",
              position: index + 1,
              url: absoluteUrl(`/products/${item.slug}`),
              name: item.title,
            })),
          }),
        }}
      />
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Products</h1>
      </div>

      {items.length === 0 ? (
        <div className="rounded-lg border border-dashed border-zinc-300 p-10 text-center">
          <p className="text-zinc-600">No products found yet. Please check other Products.</p>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item: (typeof items)[number]) => {
            const firstImage = item.images[0]?.url;
            const displayPrice = item.variants[0]?.price ?? item.basePrice;
            const rating = getRatingStats(item.customizationConfig);

            return (
              <article key={item.id} className="overflow-hidden rounded-xl border border-zinc-200">
                <Link href={`/products/${item.slug}`}>
                  <div className="aspect-[4/3] bg-zinc-100">
                    {firstImage ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={firstImage} alt={item.title} className="h-full w-full object-cover" />
                    ) : (
                      <div className="flex h-full items-center justify-center text-sm text-zinc-500">No image</div>
                    )}
                  </div>
                </Link>
                <div className="space-y-2 p-4">
                  <p className="text-xs uppercase tracking-wide text-zinc-500">{item.category.name}</p>
                  <Link href={`/products/${item.slug}`} className="block text-base font-semibold hover:underline">
                    {item.title}
                  </Link>
                  <p className="text-xs text-zinc-500">
                    <span className="font-semibold text-amber-400">{rating.stars}</span>{" "}
                    ({rating.count} reviews)
                  </p>
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium">{formatMoney(displayPrice, "CAD", "en-CA")}</p>
                    <span className="rounded bg-zinc-100 px-2 py-1 text-xs">{item.productType}</span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
