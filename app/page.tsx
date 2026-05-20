import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/src/lib/db/prisma";
import { formatMoney } from "@/src/lib/utils/money";
import { ShieldCheck, Truck, Package, Lock } from "lucide-react";
import { HeroSlider } from "@/src/components/store/hero-slider";
import { CategorySlider } from "@/src/components/store/category-slider";
import { SITE_NAME, SITE_TAGLINE, absoluteUrl } from "@/src/lib/seo";

export const metadata: Metadata = {
  title: "Best Canvas & Neon Prints in Canada | Glowinkart",
  description: SITE_TAGLINE,
  alternates: {
    canonical: "/",
  },
};

export const revalidate = 300; // Revalidate every 5 minutes for home page collections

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
    .map((entry: any) => {
      if (!entry || typeof entry !== "object" || Array.isArray(entry)) return 0;
      const value = Number((entry as Record<string, unknown>).rating);
      return Number.isFinite(value) ? Math.min(5, Math.max(1, Math.trunc(value))) : 0;
    })
    .filter((value) => value > 0);

  if (ratings.length === 0) {
    return { average: 0, count: 0, stars: "☆☆☆☆☆" };
  }

  const average = Number((ratings.reduce((sum, value) => sum + value, 0) / ratings.length).toFixed(1));
  const filled = Math.max(0, Math.min(5, Math.round(average)));
  return { average, count: ratings.length, stars: `${"★".repeat(filled)}${"☆".repeat(5 - filled)}` };
}

export default async function Home() {
  const siteUrl = absoluteUrl();
  const organizationJsonLd = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: SITE_NAME,
    url: siteUrl,
    logo: absoluteUrl("/glowinkart-logo.webp"),
    sameAs: ["https://instagram.com", "https://facebook.com", "https://youtube.com"],
  };
  const websiteJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE_NAME,
    url: siteUrl,
    potentialAction: {
      "@type": "SearchAction",
      target: `${siteUrl}/products?q={search_term_string}`,
      "query-input": "required name=search_term_string",
    },
  };
  const featuredCategoriesPromise = (async () => {
    try {
      return await prisma.category.findMany({
        where: { isFeatured: true },
        select: {
          id: true,
          name: true,
          slug: true,
          featuredImageUrl: true,
        },
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
        take: 24,
      });
    } catch {
      // Backward compatibility when DB/client is not yet migrated with category slider fields.
      return await prisma.category.findMany({
        select: {
          id: true,
          name: true,
          slug: true,
        },
        orderBy: { name: "asc" },
        take: 24,
      }).then((rows) => rows.map((row) => ({ ...row, featuredImageUrl: null })));
    }
  })();

  const [featured, neonCollection, canvasCollection, customProductCollection, featuredCategories] = await Promise.all([
    prisma.product.findMany({
      where: { status: "ACTIVE", isFeatured: true },
      select: {
        id: true,
        title: true,
        slug: true,
        basePrice: true,
        images: {
          orderBy: { sortOrder: "asc" },
          take: 1,
          select: { url: true },
        },
        variants: {
          where: { isActive: true },
          orderBy: { isDefault: "desc" },
          take: 1,
          select: { price: true },
        },
        customizationConfig: true,
      },
      take: 6,
      orderBy: { createdAt: "desc" },
    }),
    prisma.product.findMany({
      where: { status: "ACTIVE", productType: "NEON" },
      select: {
        id: true,
        title: true,
        slug: true,
        basePrice: true,
        images: {
          orderBy: { sortOrder: "asc" },
          take: 1,
          select: { url: true },
        },
        variants: {
          where: { isActive: true },
          orderBy: { isDefault: "desc" },
          take: 1,
          select: { price: true },
        },
        customizationConfig: true,
      },
      take: 12,
      orderBy: { createdAt: "desc" },
    }),
    prisma.product.findMany({
      where: { status: "ACTIVE", productType: "CANVAS" },
      select: {
        id: true,
        title: true,
        slug: true,
        basePrice: true,
        images: {
          orderBy: { sortOrder: "asc" },
          take: 1,
          select: { url: true },
        },
        variants: {
          where: { isActive: true },
          orderBy: { isDefault: "desc" },
          take: 1,
          select: { price: true },
        },
        customizationConfig: true,
      },
      take: 12,
      orderBy: { createdAt: "desc" },
    }),
    prisma.product.findMany({
      where: {
        status: "ACTIVE",
        customizationType: { not: "NONE" },
      },
      select: {
        id: true,
        title: true,
        slug: true,
        basePrice: true,
        images: {
          orderBy: { sortOrder: "asc" },
          take: 1,
          select: { url: true },
        },
        variants: {
          where: { isActive: true },
          orderBy: { isDefault: "desc" },
          take: 1,
          select: { price: true },
        },
        customizationConfig: true,
      },
      take: 12,
      orderBy: { createdAt: "desc" },
    }),
    featuredCategoriesPromise,
  ]);

  // Cloudinary images - update public IDs to match your uploaded images
  // Go to Cloudinary Media Library, click each image to see its public ID
  const sliderSlides = [
    {
      id: "s1",
      title: "Canvas Art That Makes Walls Speak",
      subtitle: "Curated designs and custom photo canvases with premium print quality.",
      ctaHref: "/products?type=CANVAS",
      ctaLabel: "Explore Canvas",
      imageUrl: "https://res.cloudinary.com/dbpd51sj3/image/upload/v1/shopping_arcjbl", // Replace with actual public ID
    },
    {
      id: "s2",
      title: "Neon Signs Built for Brand Visibility",
      subtitle: "Design business neon signs with custom fonts, colors, and shapes.",
      ctaHref: "/products?type=NEON",
      ctaLabel: "Explore Neon",
      imageUrl: "https://res.cloudinary.com/dbpd51sj3/image/upload/v1/xukq6qkllg4libu28015_pvxyh7", // Replace with actual public ID
    },
    {
      id: "s3",
      title: "From Idea to Delivery in One Flow",
      subtitle: "Upload your concept, preview options, pay securely, and track your order.",
      ctaHref: "/products",
      ctaLabel: "Start Shopping",
      imageUrl: "https://res.cloudinary.com/dbpd51sj3/image/upload/v1/cut_to_shape_seqxea ", // Replace with actual public ID
    },
  ];

  return (
    <main className="site-container flex flex-col gap-12 py-10">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteJsonLd) }}
      />
      <HeroSlider slides={sliderSlides} />
      <CategorySlider categories={featuredCategories} />

      <section className="rounded-2xl border border-zinc-200 bg-[var(--brand-surface)] px-6 py-8">
        <p className="text-center text-xs font-semibold uppercase tracking-[0.18em] text-zinc-500">
          Canada Made Promise
        </p>
        <div className="mt-6 grid gap-6 text-center sm:grid-cols-2 lg:grid-cols-4">
          <div className="soft-card px-4 py-5">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-zinc-600 text-[var(--brand-pink)]">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <p className="mt-3 text-sm font-semibold text-zinc-700">Proudly Made in Canada</p>
            <p className="mt-2 text-xs text-zinc-500">Premium craftsmanship by local makers.</p>
          </div>
          <div className="soft-card px-4 py-5">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-zinc-600 text-[var(--brand-pink)]">
              <Truck className="h-5 w-5" />
            </div>
            <p className="mt-3 text-sm font-semibold text-zinc-700">Free, Fast Shipping</p>
            <p className="mt-2 text-xs text-zinc-500">Canada-wide delivery in 5-10 business days.</p>
          </div>
          <div className="soft-card px-4 py-5">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-zinc-600 text-[var(--brand-pink)]">
              <Package className="h-5 w-5" />
            </div>
            <p className="mt-3 text-sm font-semibold text-zinc-700">10,000+ Safe Deliveries</p>
            <p className="mt-2 text-xs text-zinc-500">Secure packaging for every order.</p>
          </div>
          <div className="soft-card px-4 py-5">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-zinc-600 text-[var(--brand-pink)]">
              <Lock className="h-5 w-5" />
            </div>
            <p className="mt-3 text-sm font-semibold text-zinc-700">Secure Payments</p>
            <p className="mt-2 text-xs text-zinc-500">Protected checkout with trusted gateways.</p>
          </div>
        </div>
      </section>

      <section>
        <div className="mb-5 flex items-end justify-between">
          <h2 className="section-title">Best Sellers</h2>
          <Link href="/products" className="text-xs font-semibold uppercase tracking-wide text-zinc-600 hover:text-white">
            View all
          </Link>
        </div>
        <div className="grid gap-4 md:grid-cols-3 lg:grid-cols-5">
          {featured.map((item: any, index: number) => {
            const image = item.images[0]?.url;
            const price = item.variants[0]?.price ?? item.basePrice;
            const rating = getRatingStats(item.customizationConfig);
            const bg =
              index % 4 === 0
                ? "bg-[#f4dd4b]"
                : index % 4 === 1
                  ? "bg-[#c98ad2]"
                  : index % 4 === 2
                    ? "bg-[#f1767a]"
                    : "bg-[#b1d381]";
            return (
              <article key={item.id} className={`soft-card overflow-hidden ${bg}`}>
                <Link href={`/products/${item.slug}`} className="block">
                  <div className="aspect-square p-3">
                    <div className="h-full w-full overflow-hidden rounded-xl bg-[var(--brand-surface)]">
                      {image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={image} alt={item.title} className="h-full w-full object-cover" />
                      ) : (
                        <div className="flex h-full items-center justify-center text-xs text-zinc-500">No image</div>
                      )}
                    </div>
                  </div>
                </Link>
                <div className="bg-[var(--brand-surface)] px-3 py-2">
                  <p className="line-clamp-2 text-sm font-semibold">{item.title}</p>
                  <p className="mt-1 text-xs text-zinc-500">
                    <span className="font-semibold text-amber-400">{rating.stars}</span>{" "}
                    ({rating.count} reviews)
                  </p>
                  <p className="mt-1 text-xs text-zinc-600">{formatMoney(price, "CAD", "en-CA")}</p>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section className="rounded-2xl bg-[var(--brand-lilac)] px-5 py-6 sm:px-8">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-2xl font-semibold tracking-tight">How does it work?</h2>
          <Link href="/products" className="rounded-full bg-black px-4 py-2 text-xs font-semibold uppercase tracking-wide text-white">
            Start now
          </Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="soft-card p-4">
            <p className="text-sm font-semibold">Pick A Product</p>
            <p className="mt-1 text-sm text-zinc-600">Choose canvas or neon and select a ready-made or custom option.</p>
          </div>
          <div className="soft-card p-4">
            <p className="text-sm font-semibold">Set Your Style</p>
            <p className="mt-1 text-sm text-zinc-600">Upload image or set fonts, colors, sizes, and finishing details.</p>
          </div>
          <div className="soft-card p-4">
            <p className="text-sm font-semibold">Checkout & Relax</p>
            <p className="mt-1 text-sm text-zinc-600">Pay securely with Stripe and get updates as your order is produced.</p>
          </div>
        </div>
      </section>

      <section>
        <div className="mb-5 flex items-end justify-between">
          <h2 className="section-title">Neon Collection</h2>
        </div>
        <div className="grid gap-4 md:grid-cols-3 lg:grid-cols-5">
          {neonCollection.map((item: any) => {
            const image = item.images[0]?.url;
            const price = item.variants[0]?.price ?? item.basePrice;
            const rating = getRatingStats(item.customizationConfig);
            return (
              <article key={item.id} className="soft-card overflow-hidden">
                <Link href={`/products/${item.slug}`}>
                  <div className="aspect-square bg-zinc-100">
                    {image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={image} alt={item.title} className="h-full w-full object-cover" />
                    ) : (
                      <div className="flex h-full items-center justify-center text-sm text-zinc-500">No image</div>
                    )}
                  </div>
                </Link>
                <div className="p-3">
                  <p className="line-clamp-2 text-sm font-semibold">{item.title}</p>
                  <p className="mt-1 text-xs text-zinc-500">
                    <span className="font-semibold text-amber-400">{rating.stars}</span> ({rating.count} reviews)
                  </p>
                  <p className="mt-1 text-xs text-zinc-600">{formatMoney(price, "CAD", "en-CA")}</p>
                </div>
              </article>
            );
          })}
        </div>
        <div className="mt-5 flex justify-center">
          <Link href="/products?type=NEON" className="rounded-full border border-zinc-300 px-5 py-2 text-sm">
            View More
          </Link>
        </div>
      </section>

      <section>
        <div className="mb-5 flex items-end justify-between">
          <h2 className="section-title">Canvas Wall Collection</h2>
        </div>
        <div className="grid gap-4 md:grid-cols-3 lg:grid-cols-5">
          {canvasCollection.map((item: any) => {
            const image = item.images[0]?.url;
            const price = item.variants[0]?.price ?? item.basePrice;
            const rating = getRatingStats(item.customizationConfig);
            return (
              <article key={item.id} className="soft-card overflow-hidden">
                <Link href={`/products/${item.slug}`}>
                  <div className="aspect-square bg-zinc-100">
                    {image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={image} alt={item.title} className="h-full w-full object-cover" />
                    ) : (
                      <div className="flex h-full items-center justify-center text-sm text-zinc-500">No image</div>
                    )}
                  </div>
                </Link>
                <div className="p-3">
                  <p className="line-clamp-2 text-sm font-semibold">{item.title}</p>
                  <p className="mt-1 text-xs text-zinc-500">
                    <span className="font-semibold text-amber-400">{rating.stars}</span> ({rating.count} reviews)
                  </p>
                  <p className="mt-1 text-xs text-zinc-600">{formatMoney(price, "CAD", "en-CA")}</p>
                </div>
              </article>
            );
          })}
        </div>
        <div className="mt-5 flex justify-center">
          <Link href="/products?type=CANVAS" className="rounded-full border border-zinc-300 px-5 py-2 text-sm">
            View More
          </Link>
        </div>
      </section>

      <section>
        <div className="mb-5 flex items-end justify-between">
          <h2 className="section-title">Custom Product Collection</h2>
        </div>
        <div className="grid gap-4 md:grid-cols-3 lg:grid-cols-5">
          {customProductCollection.map((item: any) => {
            const image = item.images[0]?.url;
            const price = item.variants[0]?.price ?? item.basePrice;
            const rating = getRatingStats(item.customizationConfig);
            return (
              <article key={item.id} className="soft-card overflow-hidden">
                <Link href={`/products/${item.slug}`}>
                  <div className="aspect-square bg-zinc-100">
                    {image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={image} alt={item.title} className="h-full w-full object-cover" />
                    ) : (
                      <div className="flex h-full items-center justify-center text-sm text-zinc-500">No image</div>
                    )}
                  </div>
                </Link>
                <div className="p-3">
                  <p className="line-clamp-2 text-sm font-semibold">{item.title}</p>
                  <p className="mt-1 text-xs text-zinc-500">
                    <span className="font-semibold text-amber-400">{rating.stars}</span> ({rating.count} reviews)
                  </p>
                  <p className="mt-1 text-xs text-zinc-600">{formatMoney(price, "CAD", "en-CA")}</p>
                </div>
              </article>
            );
          })}
        </div>
        <div className="mt-5 flex justify-center">
          <Link href="/products?type=CUSTOM" className="rounded-full border border-zinc-300 px-5 py-2 text-sm">
            View More
          </Link>
        </div>
      </section>

      <section className="rounded-2xl border border-white/10 bg-[radial-gradient(circle_at_18%_18%,rgba(255,143,214,0.2),transparent_55%),linear-gradient(140deg,#1a1021,#0f0f16)] px-6 py-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-[0.3em] text-zinc-400">Reviews</p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-white">Loved by canvas & neon buyers</h2>
            <p className="mt-2 max-w-2xl text-sm text-zinc-300">
              Real feedback from customers who ordered prints, neon signs, and custom artwork.
            </p>
          </div>
          <Link
            href="/reviews"
            className="inline-flex items-center rounded-full border border-white/30 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-white transition hover:border-[var(--brand-pink)]"
          >
            View all reviews
          </Link>
        </div>
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {[{ quote: "The colors came out perfect and the packaging was super secure.", name: "Alicia M.", product: "Canvas Wall Art" }, { quote: "Our neon sign arrived fast and looks incredible in the studio.", name: "Jordan P.", product: "Custom Neon Sign" }, { quote: "Easy upload, clear preview, and the final print matched exactly.", name: "Chris R.", product: "Photo Canvas" }].map((review: any) => (
            <article key={review.name} className="soft-card border border-white/10 bg-white/5 p-5">
              <p className="text-xs uppercase tracking-[0.2em] text-[var(--brand-pink)]">{"★★★★★"}</p>
              <p className="mt-3 text-sm text-zinc-200">&quot;{review.quote}&quot;</p>
              <div className="mt-4 text-xs text-zinc-400">
                <span className="font-semibold text-zinc-200">{review.name}</span> &middot; {review.product}
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="soft-card overflow-hidden">
        <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-[linear-gradient(135deg,rgba(255,77,190,0.2),rgba(18,18,24,0.9))] px-6 py-8 text-center sm:px-10">
          <div className="pointer-events-none absolute -right-12 top-1/2 h-48 w-48 -translate-y-1/2 rounded-full bg-[var(--brand-pink)]/20 blur-3xl" />
          <p className="text-xs uppercase tracking-[0.3em] text-zinc-400">Start Your Custom Order</p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight text-white">Ready to create your custom print?</h2>
          <p className="mx-auto mt-2 max-w-2xl text-sm text-zinc-300">
            Upload your design, preview the final look, and get fast delivery with transparent pricing.
          </p>
          <Link
            href="/products"
            className="mx-auto mt-5 inline-flex items-center justify-center rounded-full bg-black px-6 py-3 text-xs font-semibold uppercase tracking-wide text-white"
          >
            Start your custom order
          </Link>
        </div>
      </section>
    </main>
  );
}
