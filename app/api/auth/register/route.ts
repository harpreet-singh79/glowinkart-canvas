import { NextResponse } from "next/server";
import { prisma } from "@/src/lib/db/prisma";
import { hashPassword, validatePasswordStrength } from "@/src/lib/auth/password";
import { roleFromEmail } from "@/src/lib/auth/config";
import { enforceRateLimit } from "@/src/lib/security/rate-limit";

export async function POST(request: Request) {
  const rate = enforceRateLimit(request, {
    key: "auth-register",
    limit: 8,
    windowMs: 10 * 60 * 1000,
  });
  if (rate.limited) {
    return NextResponse.json(
      { error: "Too many signup attempts. Please try again later." },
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
    const body = (await request.json()) as {
      email?: string;
      password?: string;
      fullName?: string;
    };

    const email = String(body.email ?? "").toLowerCase().trim();
    const password = String(body.password ?? "");
    const fullName = String(body.fullName ?? "").trim();

    if (!email || !password) {
      return NextResponse.json({ error: "Email and password are required." }, { status: 400 });
    }

    const passwordError = validatePasswordStrength(password);
    if (passwordError) {
      return NextResponse.json({ error: passwordError }, { status: 400 });
    }

    const exists = await prisma.user.findUnique({ where: { email }, select: { id: true } });
    if (exists) {
      return NextResponse.json({ error: "User already exists." }, { status: 409 });
    }

    const user = await prisma.user.create({
      data: {
        email,
        fullName: fullName || null,
        passwordHash: hashPassword(password),
        role: roleFromEmail(email),
      },
      select: { id: true, email: true, role: true },
    });

    return NextResponse.json({ item: user }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to register user.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
