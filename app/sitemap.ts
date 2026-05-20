import type { MetadataRoute } from "next";
import { prisma } from "@/src/lib/db/prisma";
import { absoluteUrl } from "@/src/lib/seo";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseRoutes: MetadataRoute.Sitemap = [
    { url: absoluteUrl("/"), priority: 1 },
    { url: absoluteUrl("/products"), priority: 0.9 },
    { url: absoluteUrl("/blogs"), priority: 0.7 },
    { url: absoluteUrl("/about"), priority: 0.7 },
    { url: absoluteUrl("/contact"), priority: 0.7 },
    { url: absoluteUrl("/reviews"), priority: 0.6 },
    { url: absoluteUrl("/faqs"), priority: 0.6 },
    { url: absoluteUrl("/request-quote"), priority: 0.6 },
  ];

  const [productEntries, categoryEntries, blogEntries] = await Promise.all([
    prisma.product
      .findMany({
        where: { status: "ACTIVE" },
        select: { slug: true, updatedAt: true },
      })
      .then((items: Array<{ slug: string; updatedAt: Date }>) =>
        items.map((item) => ({
          url: absoluteUrl(`/products/${item.slug}`),
          lastModified: item.updatedAt,
          priority: 0.8,
        })),
      )
      .catch(() => [] as MetadataRoute.Sitemap),
    prisma.category
      .findMany({
        select: { slug: true, updatedAt: true },
      })
      .then((items: Array<{ slug: string; updatedAt: Date }>) =>
        items.map((item) => ({
          url: absoluteUrl(`/products/category/${item.slug}`),
          lastModified: item.updatedAt,
          priority: 0.75,
        })),
      )
      .catch(() => [] as MetadataRoute.Sitemap),
    prisma
      .$queryRawUnsafe<{ slug: string; updatedAt: Date }[]>(
        'SELECT "slug", "updatedAt" FROM "BlogPost" WHERE "status" = \'PUBLISHED\'',
      )
      .then((items: Array<{ slug: string; updatedAt: Date }>) =>
        items.map((item) => ({
          url: absoluteUrl(`/blogs/${item.slug}`),
          lastModified: item.updatedAt,
          priority: 0.6,
        })),
      )
      .catch(() => [] as MetadataRoute.Sitemap),
  ]);

  return [...baseRoutes, ...productEntries, ...categoryEntries, ...blogEntries];
}
