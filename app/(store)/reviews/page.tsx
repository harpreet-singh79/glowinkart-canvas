import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/src/lib/db/prisma";
import { SITE_NAME } from "@/src/lib/seo";

export const revalidate = 300; // Revalidate every 5 minutes for reviews

export const metadata: Metadata = {
  title: `Customer Reviews | ${SITE_NAME}`,
  description: "Real reviews and photos from customers who ordered canvas prints and neon signs.",
  alternates: {
    canonical: "/reviews",
  },
};

type ReviewItem = {
  id: string;
  productSlug: string;
  productTitle: string;
  productCategory: string;
  name: string;
  rating: number;
  comment: string;
};

function asRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return value as Record<string, unknown>;
}

function parseProductReviews(config: Record<string, unknown>) {
  const manual = Array.isArray(config.reviews) ? config.reviews : [];
  const approvedSubmissions = Array.isArray(config.customerReviewSubmissions)
    ? config.customerReviewSubmissions.filter(
        (entry) => entry && typeof entry === "object" && !Array.isArray(entry) && Boolean((entry as Record<string, unknown>).isVisible),
      )
    : [];

  return [...manual, ...approvedSubmissions]
    .map((entry) => {
      const row = asRecord(entry);
      const name = String(row.name ?? "Customer").trim() || "Customer";
      const rating = Math.min(5, Math.max(1, Math.trunc(Number(row.rating) || 5)));
      const comment = String(row.comment ?? "").trim();
      if (!comment) return null;
      return { name, rating, comment };
    })
    .filter((entry): entry is { name: string; rating: number; comment: string } => Boolean(entry));
}

function stars(rating: number) {
  const safe = Math.min(5, Math.max(1, Math.trunc(rating)));
  return `${"★".repeat(safe)}${"☆".repeat(5 - safe)}`;
}

export default async function ReviewsPage() {
  const products = await prisma.product.findMany({
    where: { status: "ACTIVE" },
    select: {
      id: true,
      title: true,
      slug: true,
      category: { select: { name: true } },
      customizationConfig: true,
    },
    orderBy: { createdAt: "desc" },
  });

  const allReviews: ReviewItem[] = [];
  for (const product of products) {
    const config =
      product.customizationConfig && typeof product.customizationConfig === "object"
        ? (product.customizationConfig as Record<string, unknown>)
        : {};
    const reviews = parseProductReviews(config);
    for (const review of reviews) {
      allReviews.push({
        id: `${product.id}-${review.name}-${review.comment.slice(0, 24)}`,
        productSlug: product.slug,
        productTitle: product.title,
        productCategory: product.category.name,
        name: review.name,
        rating: review.rating,
        comment: review.comment,
      });
    }
  }

  return (
    <main className="mx-auto w-full max-w-6xl px-6 py-12">
      <h1 className="text-3xl font-semibold">Customer Reviews</h1>
      <p className="mt-2 text-zinc-500">Verified and approved reviews from all products.</p>

      {allReviews.length === 0 ? (
        <div className="mt-6 rounded-lg border border-dashed border-zinc-300 p-8 text-center text-zinc-500">
          No reviews are published yet.
        </div>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {allReviews.map((review) => (
            <article key={review.id} className="rounded-xl border border-zinc-200 p-4">
              <p className="text-xs uppercase tracking-wide text-zinc-500">{review.productCategory}</p>
              <Link href={`/products/${review.productSlug}`} className="mt-1 block text-sm font-semibold hover:underline">
                {review.productTitle}
              </Link>
              <div className="mt-2 flex items-center justify-between">
                <p className="text-sm font-semibold">{review.name}</p>
                <p className="text-sm font-semibold text-amber-400">{stars(review.rating)}</p>
              </div>
              <p className="mt-2 text-sm text-zinc-700">{review.comment}</p>
            </article>
          ))}
        </div>
      )}
    </main>
  );
}
