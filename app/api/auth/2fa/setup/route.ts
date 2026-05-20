import { NextResponse } from "next/server";
import { auth } from "@/src/lib/auth";
import { prisma } from "@/src/lib/db/prisma";
import { generateTwoFactorSecret, toOtpAuthUrl } from "@/src/lib/auth/totp";
import { enforceRateLimit } from "@/src/lib/security/rate-limit";

export async function POST(request: Request) {
  const rate = enforceRateLimit(request, {
    key: "auth-2fa-setup",
    limit: 10,
    windowMs: 10 * 60 * 1000,
  });
  if (rate.limited) {
    return NextResponse.json({ error: "Too many requests. Please try again later." }, { status: 429 });
  }

  const session = await auth();
  if (!session?.user?.id || !session.user.email) {
    return NextResponse.json({ error: "Unauthenticated." }, { status: 401 });
  }

  try {
    const secret = generateTwoFactorSecret();
    await prisma.user.update({
      where: { id: session.user.id },
      data: {
        twoFactorSecret: secret,
        twoFactorEnabled: false,
      },
    });

    return NextResponse.json({
      secret,
      otpauthUrl: toOtpAuthUrl(secret, session.user.email),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to setup 2FA.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
