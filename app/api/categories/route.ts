import { NextResponse } from "next/server";
import { prisma } from "@/src/lib/db/prisma";

export async function GET() {
  try {
    const items = await prisma.category.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      include: {
        _count: {
          select: {
            products: {
              where: {
                status: "ACTIVE",
              },
            },
          },
        },
      },
    });

    return NextResponse.json({
      items: items.map((item: (typeof items)[number]) => ({
        id: item.id,
        name: item.name,
        slug: item.slug,
        description: item.description,
        featuredImageUrl: item.featuredImageUrl,
        isFeatured: item.isFeatured,
        sortOrder: item.sortOrder,
        productCount: item._count.products,
      })),
    }, {
      headers: {
        "Cache-Control": "public, max-age=300, s-maxage=1800, stale-while-revalidate=3600",
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to fetch categories.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
