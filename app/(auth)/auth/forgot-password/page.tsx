"use client";

import Link from "next/link";
import { useState } from "react";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [resetUrl, setResetUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setMessage(null);
    setResetUrl(null);
    setError(null);

    const res = await fetch("/api/auth/forgot-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });

    const body = (await res.json().catch(() => ({}))) as { error?: string; resetUrl?: string };
    setPending(false);

    if (!res.ok) {
      setError(body.error ?? "Failed to process request.");
      return;
    }

    setMessage("If this email exists, password reset instructions were generated.");
    if (body.resetUrl) {
      setResetUrl(body.resetUrl);
    }
  }

  return (
    <main className="mx-auto w-full max-w-md px-6 py-14">
      <h1 className="text-2xl font-semibold">Forgot Password</h1>
      <p className="mt-2 text-sm text-zinc-600">Enter your email to generate a password reset link.</p>

      <form onSubmit={onSubmit} className="mt-6 space-y-4 rounded-xl border border-zinc-200 p-4">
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

        {error && <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        {message && <p className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{message}</p>}
        {resetUrl && (
          <p className="rounded-md border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-700 break-all">
            Dev reset link: <a className="underline" href={resetUrl}>{resetUrl}</a>
          </p>
        )}

        <button
          type="submit"
          disabled={pending}
          className="w-full rounded-md bg-black px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
        >
          {pending ? "Generating..." : "Generate Reset Link"}
        </button>
      </form>

      <p className="mt-4 text-sm">
        Back to{" "}
        <Link href="/auth/login" className="underline underline-offset-4">
          login
        </Link>
      </p>
    </main>
  );
}
