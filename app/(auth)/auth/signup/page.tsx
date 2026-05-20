"use client";

import Link from "next/link";
import { useState } from "react";
import { signIn } from "next-auth/react";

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

export default function SignupPage() {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setPending(true);

    const res = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fullName, email, password }),
    });

    const body = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) {
      setPending(false);
      setError(body.error ?? "Failed to create account.");
      return;
    }

    const login = await signIn("credentials", {
      email,
      password,
      redirect: false,
      callbackUrl: "/dashboard",
    });

    setPending(false);
    if (login?.error) {
      window.location.href = "/auth/login";
      return;
    }
    window.location.href = getSafeClientRedirect(login?.url, "/dashboard");
  }

  return (
    <main className="mx-auto w-full max-w-md px-6 py-14">
      <h1 className="text-2xl font-semibold">Create Account</h1>
      <p className="mt-2 text-sm text-zinc-600">Register to place orders, track status, and manage profile.</p>

      <form onSubmit={onSubmit} className="mt-6 space-y-4 rounded-xl border border-zinc-200 p-4">
        <label className="block">
          <span className="mb-1 block text-sm font-medium">Full Name</span>
          <input
            className="w-full rounded-md border border-zinc-300 px-3 py-2"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium">Email</span>
          <input
            type="email"
            required
            className="w-full rounded-md border border-zinc-300 px-3 py-2"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium">Password</span>
          <input
            type="password"
            required
            className="w-full rounded-md border border-zinc-300 px-3 py-2"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <p className="mt-1 text-xs text-zinc-500">Use 8+ chars with uppercase, lowercase, and number.</p>
        </label>

        {error && (
          <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
        )}

        <button
          type="submit"
          disabled={pending}
          className="w-full rounded-md bg-black px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
        >
          {pending ? "Creating..." : "Create Account"}
        </button>
      </form>

      <p className="mt-4 text-sm">
        Already have an account?{" "}
        <Link href="/auth/login" className="underline underline-offset-4">
          Login
        </Link>
      </p>
    </main>
  );
}
