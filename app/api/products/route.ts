import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/src/lib/db/prisma";

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 12;
const MAX_LIMIT = 50;

const PRODUCT_TYPES = ["CANVAS", "NEON"] as const;
const PRODUCT_STATUSES = ["DRAFT", "ACTIVE", "ARCHIVED"] as const;

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const page = Math.max(Number(searchParams.get("page") ?? DEFAULT_PAGE), 1);
    const limit = Math.min(Math.max(Number(searchParams.get("limit") ?? DEFAULT_LIMIT), 1), MAX_LIMIT);
    const skip = (page - 1) * limit;

    const category = searchParams.get("category")?.trim();
    const featured = searchParams.get("featured");
    const q = searchParams.get("q")?.trim();
    const typeParam = searchParams.get("type")?.toUpperCase();
    const statusParam = searchParams.get("status")?.toUpperCase();
    const customOnly = searchParams.get("custom") === "true";

    const productType = PRODUCT_TYPES.find((value) => value === typeParam);

    const status = PRODUCT_STATUSES.find((value) => value === statusParam) ?? "ACTIVE";

    const where = {
      status,
      ...(category ? { category: { slug: category } } : {}),
      ...(productType ? { productType } : {}),
      ...(customOnly ? { customizationType: { not: "NONE" as never } } : {}),
      ...(featured === "true" ? { isFeatured: true } : {}),
      ...(q
        ? {
            OR: [
              { title: { contains: q, mode: "insensitive" as const } },
              { description: { contains: q, mode: "insensitive" as const } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      prisma.product.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ isFeatured: "desc" }, { createdAt: "desc" }],
        select: {
          id: true,
          title: true,
          slug: true,
          description: true,
          basePrice: true,
          productType: true,
          customizationType: true,
          category: { select: { id: true, name: true, slug: true } },
          images: {
            orderBy: { sortOrder: "asc" },
            take: 1,
            select: { id: true, url: true, alt: true, publicId: true },
          },
          variants: {
            where: { isActive: true },
            orderBy: { isDefault: "desc" },
            take: 1,
            select: { id: true, title: true, price: true, isDefault: true },
          },
        },
      }),
      prisma.product.count({ where }),
    ]);

    return NextResponse.json({
      items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    }, {
      headers: {
        "Cache-Control": "public, max-age=60, s-maxage=300, stale-while-revalidate=600",
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to fetch products.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
