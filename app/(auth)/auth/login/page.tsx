"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { signIn } from "next-auth/react";

function getSafeNextPath(rawNext: string | null) {
  if (!rawNext) return "/dashboard";
  if (!rawNext.startsWith("/")) return "/dashboard";
  if (rawNext.startsWith("//")) return "/dashboard";
  if (rawNext.startsWith("/api/auth")) return "/dashboard";
  return rawNext;
}

function getSafeClientRedirect(url: string | null | undefined, fallbackPath: string) {
  if (!url) return fallbackPath;
  try {
    const parsed = new URL(url, window.location.origin);
    if (parsed.origin !== window.location.origin) return fallbackPath;
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallbackPath;
  }
}

export default function LoginPage() {
  const searchParams = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [totp, setTotp] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const next = getSafeNextPath(searchParams.get("next"));

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setPending(true);

    const result = await signIn("credentials", {
      email,
      password,
      totp,
      redirect: false,
      callbackUrl: next,
    });

    setPending(false);
    if (result?.error) {
      setError("Invalid credentials or 2FA code.");
      return;
    }

    window.location.href = getSafeClientRedirect(result?.url, next);
  }

  const providerError = searchParams.get("error") === "github_2fa";

  return (
    <main className="mx-auto w-full max-w-md px-6 py-14">
      <h1 className="text-2xl font-semibold">Login</h1>
      <p className="mt-2 text-sm text-zinc-600">Sign in to access your account and dashboards.</p>

      <form onSubmit={onSubmit} className="mt-6 space-y-4 rounded-xl border border-zinc-200 p-4">
        <label className="block">
          <span className="mb-1 block text-sm font-medium">Email</span>
          <input
            type="email"
            className="w-full rounded-md border border-zinc-300 px-3 py-2"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium">Password</span>
          <input
            type="password"
            className="w-full rounded-md border border-zinc-300 px-3 py-2"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium">2FA Code (if enabled)</span>
          <input
            inputMode="numeric"
            pattern="[0-9]*"
            className="w-full rounded-md border border-zinc-300 px-3 py-2"
            value={totp}
            onChange={(e) => setTotp(e.target.value)}
            placeholder="123456"
          />
        </label>

        {(error || providerError) && (
          <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {error || "GitHub login is disabled while 2FA is enabled. Use email login + 2FA code."}
          </p>
        )}

        <button
          type="submit"
          disabled={pending}
          className="w-full rounded-md bg-black px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
        >
          {pending ? "Signing in..." : "Sign In"}
        </button>
      </form>

      <div className="mt-4 flex items-center justify-between text-sm">
        <Link href="/auth/signup" className="underline underline-offset-4">
          Create account
        </Link>
        <Link href="/auth/forgot-password" className="underline underline-offset-4">
          Forgot password?
        </Link>
      </div>
    </main>
  );
}
