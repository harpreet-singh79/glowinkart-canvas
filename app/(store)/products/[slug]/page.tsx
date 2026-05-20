import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { prisma } from "@/src/lib/db/prisma";
import { AddToCartForm } from "@/src/components/store/add-to-cart-form";
import { ProductMediaPreview } from "@/src/components/store/product-media-preview";
import { ProductInfoTabs } from "@/src/components/store/product-info-tabs";
import { ProductReviewForm } from "@/src/components/store/product-review-form";
import { formatMoney } from "@/src/lib/utils/money";
import { SITE_NAME, absoluteUrl } from "@/src/lib/seo";

export const revalidate = 300; // Revalidate every 5 minutes for product pages

type PageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const product = await prisma.product.findFirst({
    where: { slug, status: "ACTIVE" },
    include: {
      images: { orderBy: { sortOrder: "asc" }, take: 1 },
    },
  });

  if (!product) {
    return {
      title: "Product not found",
      robots: { index: false, follow: false },
    };
  }

  const title = product.seoTitle || product.title;
  const description = product.seoDescription || product.description || `Shop ${product.title} at ${SITE_NAME}.`;
  const image = product.images[0]?.url;

  return {
    title,
    description,
    alternates: {
      canonical: `/products/${product.slug}`,
    },
    openGraph: image
      ? {
          title,
          description,
          images: [{ url: image }],
        }
      : {
          title,
          description,
        },
  };
}

type AdditionalDetail = { label: string; value: string };
type ProductReview = { name: string; rating: number; comment: string };
type ProductFaq = { question: string; answer: string };
type CustomerImage = { imageUrl: string; customerName?: string };
type RatingStats = { average: number; count: number; stars: string };

function asRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return value as Record<string, unknown>;
}

function parseAdditionalDetails(config: Record<string, unknown>): AdditionalDetail[] {
  const value = config.additionalDetails;
  if (!Array.isArray(value)) return [];
  return value
    .map((entry) => {
      const row = asRecord(entry);
      const label = String(row.label ?? "").trim();
      const detailValue = String(row.value ?? "").trim();
      return { label, value: detailValue };
    })
    .filter((entry) => entry.label && entry.value);
}

function parseReviews(config: Record<string, unknown>): ProductReview[] {
  const value = config.reviews;
  if (!Array.isArray(value)) return [];
  return value
    .map((entry) => {
      const row = asRecord(entry);
      const name = String(row.name ?? "Customer").trim() || "Customer";
      const rating = Math.min(5, Math.max(1, Math.trunc(Number(row.rating) || 5)));
      const comment = String(row.comment ?? "").trim();
      return { name, rating, comment };
    })
    .filter((entry) => entry.comment);
}

function parseVisibleCustomerReviews(config: Record<string, unknown>): ProductReview[] {
  const value = config.customerReviewSubmissions;
  if (!Array.isArray(value)) return [];
  return value
    .map((entry) => {
      const row = asRecord(entry);
      if (!row.isVisible) return null;
      const name = String(row.name ?? "Customer").trim() || "Customer";
      const rating = Math.min(5, Math.max(1, Math.trunc(Number(row.rating) || 5)));
      const comment = String(row.comment ?? "").trim();
      if (!comment) return null;
      return { name, rating, comment };
    })
    .filter((entry): entry is ProductReview => Boolean(entry));
}

function parseProductFaqs(config: Record<string, unknown>): ProductFaq[] {
  const value = config.productFaqs;
  if (!Array.isArray(value)) return [];
  return value
    .map((entry) => {
      const row = asRecord(entry);
      const question = String(row.question ?? "").trim();
      const answer = String(row.answer ?? "").trim();
      return { question, answer };
    })
    .filter((entry) => entry.question && entry.answer);
}

function parseCustomerImages(config: Record<string, unknown>): CustomerImage[] {
  const value = config.customerImages;
  if (!Array.isArray(value)) return [];
  return value
    .map((entry) => {
      const row = asRecord(entry);
      const imageUrl = String(row.imageUrl ?? "").trim();
      const customerName = String(row.customerName ?? "").trim();
      return {
        imageUrl,
        customerName: customerName || undefined,
      };
    })
    .filter((entry) => entry.imageUrl);
}

function getRatingStats(config: Record<string, unknown>): RatingStats {
  const reviews = [...parseReviews(config), ...parseVisibleCustomerReviews(config)];
  if (reviews.length === 0) return { average: 0, count: 0, stars: "☆☆☆☆☆" };
  const total = reviews.reduce((sum, review) => sum + review.rating, 0);
  const average = Number((total / reviews.length).toFixed(1));
  const filled = Math.max(0, Math.min(5, Math.round(average)));
  return { average, count: reviews.length, stars: `${"★".repeat(filled)}${"☆".repeat(5 - filled)}` };
}

function extractColorTag(raw: string | null | undefined) {
  const source = (raw ?? "").trim();
  if (!source) return "";
  const match = source.match(/(?:^|\[|\||\s)color\s*[:=]\s*([^\]\|]+)/i);
  return match?.[1]?.trim() ?? "";
}

const GLOBAL_FAQS: ProductFaq[] = [
  {
    question: "How long does production take?",
    answer: "Most orders are produced in 3-5 business days. Large custom jobs can take longer.",
  },
  {
    question: "Do you provide installation support?",
    answer: "Yes, we include installation guidance and wiring instructions with every neon order.",
  },
  {
    question: "Can I request a custom size and color?",
    answer: "Yes. Use the customization panel on the product page or contact support for special requests.",
  },
];

export default async function ProductDetailPage({ params }: PageProps) {
  const { slug } = await params;
  const product = await prisma.product.findFirst({
    where: { slug, status: "ACTIVE" },
    select: {
      id: true,
      title: true,
      slug: true,
      description: true,
      basePrice: true,
      productType: true,
      customizationType: true,
      customizationConfig: true,
      seoTitle: true,
      seoDescription: true,
      category: {
        select: {
          id: true,
          name: true,
          slug: true,
        },
      },
      images: {
        orderBy: { sortOrder: "asc" },
        select: {
          id: true,
          url: true,
          alt: true,
          publicId: true,
        },
      },
      variants: {
        where: { isActive: true },
        orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
        select: {
          id: true,
          title: true,
          price: true,
          isDefault: true,
        },
      },
    },
  });

  if (!product) {
    notFound();
  }

  const variants = product.variants.map((variant: { id: string; title: string; price: number }) => ({
    id: variant.id,
    title: variant.title,
    price: Number(variant.price),
  }));
  const simpleNeonColorChoices =
    product.productType === "NEON" && product.customizationType === "NONE"
      ? Array.from(
          new Set(
            product.images
              .map((image: { alt: string | null; publicId: string | null }) => extractColorTag(image.alt) || extractColorTag(image.publicId))
              .filter(Boolean),
          ),
        )
      : [];
  const config = asRecord(product.customizationConfig);
  const additionalDetails = parseAdditionalDetails(config);
  const reviews = [...parseReviews(config), ...parseVisibleCustomerReviews(config)];
  const rating = getRatingStats(config);
  const productFaqs = parseProductFaqs(config);
  const customerImages = parseCustomerImages(config);
  const productUrl = absoluteUrl(`/products/${product.slug}`);
  const productJsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.title,
    image: product.images.map((image: { url: string }) => image.url),
    description: product.seoDescription || product.description || undefined,
    sku: product.variants[0]?.sku || undefined,
    brand: { "@type": "Brand", name: SITE_NAME },
    offers: {
      "@type": "Offer",
      url: productUrl,
      priceCurrency: "CAD",
      price: Number(product.basePrice),
      availability: "https://schema.org/InStock",
    },
    aggregateRating:
      rating.count > 0
        ? {
            "@type": "AggregateRating",
            ratingValue: rating.average,
            reviewCount: rating.count,
          }
        : undefined,
  };
  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: absoluteUrl("/") },
      { "@type": "ListItem", position: 2, name: "Products", item: absoluteUrl("/products") },
      { "@type": "ListItem", position: 3, name: product.title, item: productUrl },
    ],
  };
  const faqJsonLd =
    productFaqs.length > 0
      ? {
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: productFaqs.map((faq) => ({
            "@type": "Question",
            name: faq.question,
            acceptedAnswer: { "@type": "Answer", text: faq.answer },
          })),
        }
      : null;

  const relatedByCategory = await prisma.product.findMany({
    where: {
      status: "ACTIVE",
      id: { not: product.id },
      categoryId: product.categoryId,
    },
    include: {
      images: { orderBy: { sortOrder: "asc" }, take: 1 },
      variants: { where: { isActive: true }, orderBy: { isDefault: "desc" }, take: 1 },
      category: true,
    },
    orderBy: [{ isFeatured: "desc" }, { createdAt: "desc" }],
    take: 4,
  });

  const relatedProducts =
    relatedByCategory.length >= 4
      ? relatedByCategory
      : await prisma.product.findMany({
          where: {
            status: "ACTIVE",
            id: { not: product.id },
            customizationType: product.customizationType,
          },
          include: {
            images: { orderBy: { sortOrder: "asc" }, take: 1 },
            variants: { where: { isActive: true }, orderBy: { isDefault: "desc" }, take: 1 },
            category: true,
          },
          orderBy: [{ isFeatured: "desc" }, { createdAt: "desc" }],
          take: 4,
        });

  return (
    <main className="mx-auto w-full max-w-6xl px-6 py-12">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      {faqJsonLd && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }} />
      )}
      <nav aria-label="Breadcrumb" className="mb-6 text-xs text-zinc-500">
        <ol className="flex flex-wrap items-center gap-2">
          <li>
            <Link href="/" className="hover:text-[var(--brand-pink)]">
              Home
            </Link>
          </li>
          <li>/</li>
          <li>
            <Link href="/products" className="hover:text-[var(--brand-pink)]">
              Products
            </Link>
          </li>
          <li>/</li>
          <li className="text-zinc-300">{product.title}</li>
        </ol>
      </nav>
      <div className="grid gap-8 lg:grid-cols-[1.2fr_1fr]">
        <div className="lg:sticky lg:top-24 lg:self-start">
          <ProductMediaPreview
            productType={product.productType}
            customizationType={product.customizationType}
            productTitle={product.title}
            imageUrl={product.images[0]?.url}
            gallery={product.images}
          />
        </div>

        <section className="space-y-4">
          <p className="text-sm text-zinc-500">{product.category.name}</p>
          <h1 className="text-3xl font-semibold">{product.title}</h1>
          <p className="text-sm text-zinc-500">
            <span className="font-semibold text-amber-400">{rating.stars}</span>{" "}
            <span className="text-zinc-400">({rating.count} reviews)</span>
          </p>
          {product.description && <p className="whitespace-pre-line text-zinc-700">{product.description}</p>}
          <AddToCartForm
            productId={product.id}
            productTitle={product.title}
            productType={product.productType}
            customizationType={product.customizationType}
            basePrice={Number(product.basePrice)}
            simpleNeonColorChoices={simpleNeonColorChoices}
            customizationConfig={
              product.customizationConfig && typeof product.customizationConfig === "object"
                ? (product.customizationConfig as Record<string, unknown>)
                : {}
            }
            variants={variants}
          />
        </section>
      </div>

      <div className="mt-10 space-y-8">
        <ProductInfoTabs additionalDetails={additionalDetails} reviews={reviews} faqs={productFaqs} />
        <ProductReviewForm slug={product.slug} />

        <section className="rounded-xl border border-zinc-200 p-4">
          <h2 className="text-xl font-semibold">Related Products</h2>
          {relatedProducts.length > 0 ? (
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {relatedProducts.map((related: typeof relatedProducts[number]) => {
                const firstImage = related.images[0]?.url;
                const displayPrice = related.variants[0]?.price ?? related.basePrice;
                const relatedConfig =
                  related.customizationConfig && typeof related.customizationConfig === "object"
                    ? (related.customizationConfig as Record<string, unknown>)
                    : {};
                const relatedRating = getRatingStats(relatedConfig);
                return (
                  <article key={related.id} className="overflow-hidden rounded-lg border border-zinc-200">
                    <Link href={`/products/${related.slug}`} className="block">
                      <div className="aspect-[4/3] bg-zinc-100">
                        {firstImage ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={firstImage} alt={related.title} className="h-full w-full object-cover" />
                        ) : (
                          <div className="flex h-full items-center justify-center text-xs text-zinc-500">No image</div>
                        )}
                      </div>
                    </Link>
                    <div className="space-y-1 p-3">
                      <p className="text-xs uppercase tracking-wide text-zinc-500">{related.category.name}</p>
                      <Link href={`/products/${related.slug}`} className="line-clamp-2 text-sm font-semibold hover:underline">
                        {related.title}
                      </Link>
                      <p className="text-xs text-zinc-500">
                        <span className="font-semibold text-amber-400">{relatedRating.stars}</span>{" "}
                        ({relatedRating.count} reviews)
                      </p>
                      <p className="text-sm font-medium">{formatMoney(displayPrice, "CAD", "en-CA")}</p>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <p className="mt-3 text-sm text-zinc-500">No related products found yet.</p>
          )}
        </section>

        <section className="rounded-xl border border-zinc-200 p-4">
          <h2 className="text-xl font-semibold">Global FAQs</h2>
          <div className="mt-4 space-y-2">
            {GLOBAL_FAQS.map((faq, index) => (
              <details key={`${faq.question}-${index}`} className="rounded-md border border-zinc-200 p-3">
                <summary className="cursor-pointer text-sm font-semibold">{faq.question}</summary>
                <p className="mt-2 text-sm text-zinc-700">{faq.answer}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="rounded-xl border border-zinc-200 p-4">
          <h2 className="text-xl font-semibold">Real Customer Images</h2>
          {customerImages.length > 0 ? (
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {customerImages.map((item, index) => (
                <figure key={`${item.imageUrl}-${index}`} className="overflow-hidden rounded-lg border border-zinc-200">
                  <div className="aspect-square bg-zinc-100">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={item.imageUrl} alt={item.customerName ?? `Customer image ${index + 1}`} className="h-full w-full object-cover" />
                  </div>
                  {item.customerName && <figcaption className="p-2 text-xs text-zinc-600">Shared by {item.customerName}</figcaption>}
                </figure>
              ))}
            </div>
          ) : (
            <p className="mt-3 text-sm text-zinc-500">No customer images added yet.</p>
          )}
        </section>
      </div>
    </main>
  );
}
