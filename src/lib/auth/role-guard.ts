import { auth } from "@/src/lib/auth";

export async function requireAdmin():
  Promise<{ ok: true; userId: string } | { ok: false; status: number; message: string }> {
  const session = await auth();

  if (!session?.user) {
    return {
      ok: false,
      status: 401,
      message: "Unauthenticated.",
    };
  }

  if (session.user.role !== "ADMIN") {
    return {
      ok: false,
      status: 403,
      message: "Forbidden.",
    };
  }

  return { ok: true, userId: session.user.id };
}
