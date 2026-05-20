import { NextResponse } from "next/server";
import { auth } from "@/src/lib/auth";
import { prisma } from "@/src/lib/db/prisma";
import { verifyTotpCode } from "@/src/lib/auth/totp";
import { enforceRateLimit } from "@/src/lib/security/rate-limit";

export async function POST(request: Request) {
  const rate = enforceRateLimit(request, {
    key: "auth-2fa-disable",
    limit: 12,
    windowMs: 10 * 60 * 1000,
  });
  if (rate.limited) {
    return NextResponse.json({ error: "Too many requests. Please try again later." }, { status: 429 });
  }

  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthenticated." }, { status: 401 });
  }

  try {
    const body = (await request.json()) as { code?: string };
    const code = String(body.code ?? "").trim();

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { twoFactorEnabled: true, twoFactorSecret: true },
    });

    if (!user?.twoFactorEnabled || !user.twoFactorSecret) {
      return NextResponse.json({ error: "2FA is not enabled." }, { status: 400 });
    }

    if (!verifyTotpCode(user.twoFactorSecret, code)) {
      return NextResponse.json({ error: "Invalid 2FA code." }, { status: 400 });
    }

    await prisma.user.update({
      where: { id: session.user.id },
      data: {
        twoFactorEnabled: false,
        twoFactorSecret: null,
      },
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to disable 2FA.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
