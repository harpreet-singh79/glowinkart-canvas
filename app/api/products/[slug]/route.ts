import { NextResponse } from "next/server";
import { prisma } from "@/src/lib/db/prisma";

type Context = {
  params: Promise<{ slug: string }>;
};

export async function GET(_: Request, context: Context) {
  try {
    const { slug } = await context.params;

    const product = await prisma.product.findFirst({
      where: {
        slug,
        status: "ACTIVE",
      },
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
      return NextResponse.json({ error: "Product not found." }, { status: 404 });
    }

    return NextResponse.json(
      { item: product },
      {
        headers: {
          "Cache-Control": "public, max-age=60, s-maxage=300, stale-while-revalidate=600",
        },
      },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to fetch product.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
