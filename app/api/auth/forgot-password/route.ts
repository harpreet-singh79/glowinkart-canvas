import { randomBytes } from "crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/src/lib/db/prisma";
import { hashResetToken } from "@/src/lib/auth/password";
import { enforceRateLimit } from "@/src/lib/security/rate-limit";

export async function POST(request: Request) {
  const rate = enforceRateLimit(request, {
    key: "auth-forgot-password",
    limit: 5,
    windowMs: 10 * 60 * 1000,
  });
  if (rate.limited) {
    return NextResponse.json(
      { error: "Too many requests. Please try again later." },
      {
        status: 429,
        headers: {
          "Retry-After": String(rate.retryAfterSeconds),
          "X-RateLimit-Limit": String(rate.limit),
          "X-RateLimit-Remaining": String(rate.remaining),
        },
      },
    );
  }

  try {
    const body = (await request.json()) as { email?: string };
    const email = String(body.email ?? "").toLowerCase().trim();
    if (!email) {
      return NextResponse.json({ error: "Email is required." }, { status: 400 });
    }

    const user = await prisma.user.findUnique({ where: { email }, select: { id: true } });
    if (!user) {
      return NextResponse.json({ ok: true });
    }

    const rawToken = randomBytes(32).toString("hex");
    const tokenHash = hashResetToken(rawToken);
    const expires = new Date(Date.now() + 1000 * 60 * 30);

    await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordResetTokenHash: tokenHash,
        passwordResetExpires: expires,
      },
    });

    const origin = process.env.NEXTAUTH_URL || process.env.AUTH_URL || "http://localhost:3000";
    const resetUrl = `${origin}/auth/reset-password?token=${rawToken}`;

    // Never return reset tokens to the client.
    // Integrate your email provider here to deliver `resetUrl` securely.
    if (process.env.NODE_ENV !== "production") {
      console.info(`[dev] Password reset URL for ${email}: ${resetUrl}`);
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to request password reset.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
