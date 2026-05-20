import NextAuth from "next-auth";
import GitHub from "next-auth/providers/github";
import Credentials from "next-auth/providers/credentials";
import { prisma } from "@/src/lib/db/prisma";
import { verifyPassword } from "@/src/lib/auth/password";
import { verifyTotpCode } from "@/src/lib/auth/totp";
import { roleFromEmail, type Role } from "@/src/lib/auth/config";

export const { handlers, auth, signIn, signOut } = NextAuth({
  session: {
    strategy: "jwt",
  },
  pages: {
    signIn: "/auth/login",
  },
  providers: [
    GitHub({
      clientId: process.env.AUTH_GITHUB_ID ?? "",
      clientSecret: process.env.AUTH_GITHUB_SECRET ?? "",
    }),
    Credentials({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
        totp: { label: "2FA Code", type: "text" },
      },
      async authorize(credentials) {
        const email = String(credentials?.email ?? "").toLowerCase().trim();
        const password = String(credentials?.password ?? "");
        const totp = String(credentials?.totp ?? "");

        if (!email || !password) return null;

        const user = await prisma.user.findUnique({
          where: { email },
          select: {
            id: true,
            email: true,
            fullName: true,
            role: true,
            passwordHash: true,
            twoFactorEnabled: true,
            twoFactorSecret: true,
          },
        });

        if (!user?.passwordHash) return null;
        if (!verifyPassword(password, user.passwordHash)) return null;

        if (user.twoFactorEnabled) {
          if (!user.twoFactorSecret) return null;
          if (!verifyTotpCode(user.twoFactorSecret, totp)) {
            throw new Error("Invalid two-factor code.");
          }
        }

        return {
          id: user.id,
          email: user.email,
          name: user.fullName,
          role: user.role,
        };
      },
    }),
  ],
  callbacks: {
    async redirect({ url, baseUrl }) {
      if (url.startsWith("/")) {
        return `${baseUrl}${url}`;
      }

      try {
        const target = new URL(url);
        if (target.origin === baseUrl) {
          return url;
        }
      } catch {
        return baseUrl;
      }

      return baseUrl;
    },
    async jwt({ token, user }) {
      const email = (user?.email ?? token.email ?? "").toLowerCase().trim();

      if (!email) {
        token.role = "CUSTOMER";
        return token;
      }

      token.email = email;

      // Most auth() calls happen without a fresh sign-in user payload.
      // Reuse token data to avoid hitting the DB on every request.
      if (!user && token.uid && token.role) {
        return token;
      }

      const incomingUser = user as { id?: string; role?: Role } | undefined;
      if (incomingUser?.id && incomingUser.role) {
        token.uid = incomingUser.id;
        token.role = incomingUser.role;
        return token;
      }

      const roleFromEnv = roleFromEmail(email);

      const dbUser = await prisma.user.upsert({
        where: { email },
        update: {
          fullName: user?.name ?? undefined,
        },
        create: {
          email,
          fullName: user?.name ?? null,
          role: roleFromEnv,
        },
        select: {
          id: true,
          role: true,
        },
      });

      token.uid = dbUser.id;
      token.role = dbUser.role;

      return token;
    },
    async signIn({ account, user }) {
      if (account?.provider === "github" && user.email) {
        const dbUser = await prisma.user.findUnique({
          where: { email: user.email.toLowerCase() },
          select: { twoFactorEnabled: true },
        });
        if (dbUser?.twoFactorEnabled) {
          return "/auth/login?error=github_2fa";
        }
      }
      return true;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = (token.uid as string | undefined) ?? token.sub ?? "";
        session.user.role = (token.role as Role | undefined) ?? "CUSTOMER";
      }
      return session;
    },
  },
});
