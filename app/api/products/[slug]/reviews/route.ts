import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/src/lib/db/prisma";

function asRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return value as Record<string, unknown>;
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await params;
    const payload = (await request.json().catch(() => ({}))) as {
      name?: string;
      rating?: number;
      comment?: string;
    };

    const name = String(payload.name ?? "Customer").trim() || "Customer";
    const comment = String(payload.comment ?? "").trim();
    const rating = Math.min(5, Math.max(1, Math.trunc(Number(payload.rating) || 5)));

    if (!comment) {
      return NextResponse.json({ error: "Review comment is required." }, { status: 400 });
    }

    const product = await prisma.product.findFirst({
      where: { slug, status: "ACTIVE" },
      select: { id: true, customizationConfig: true },
    });

    if (!product) {
      return NextResponse.json({ error: "Product not found." }, { status: 404 });
    }

    const config = asRecord(product.customizationConfig);
    const submissions = Array.isArray(config.customerReviewSubmissions)
      ? config.customerReviewSubmissions
      : [];

    const nextSubmissions = [
      ...submissions,
      {
        id: crypto.randomUUID(),
        name,
        rating,
        comment,
        isVisible: false,
        createdAt: new Date().toISOString(),
      },
    ];

    await prisma.product.update({
      where: { id: product.id },
      data: {
        customizationConfig: {
          ...config,
          customerReviewSubmissions: nextSubmissions,
        },
      },
    });

    return NextResponse.json({
      ok: true,
      message: "Thanks! Your review was submitted and is pending admin approval.",
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to submit review.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
