import { cookies } from "next/headers";
import { auth } from "@/src/lib/auth";
import { prisma } from "@/src/lib/db/prisma";

const CART_COOKIE_NAME = "cart_session_id";

export async function resolveCartContext() {
  const session = await auth();

  if (session?.user?.id) {
    const cart =
      (await prisma.cart.findFirst({
        where: { userId: session.user.id },
        orderBy: { createdAt: "desc" },
      })) ??
      (await prisma.cart.create({
        data: { userId: session.user.id },
      }));

    return { cart, newSessionId: undefined as string | undefined };
  }

  const cookieStore = await cookies();
  const sessionIdFromCookie = cookieStore.get(CART_COOKIE_NAME)?.value;

  if (sessionIdFromCookie) {
    const cart =
      (await prisma.cart.findUnique({
        where: { sessionId: sessionIdFromCookie },
      })) ??
      (await prisma.cart.create({
        data: { sessionId: sessionIdFromCookie },
      }));

    return { cart, newSessionId: undefined as string | undefined };
  }

  const newSessionId = crypto.randomUUID();
  const cart = await prisma.cart.create({
    data: { sessionId: newSessionId },
  });

  return { cart, newSessionId };
}

export const CART_SESSION_COOKIE = CART_COOKIE_NAME;

