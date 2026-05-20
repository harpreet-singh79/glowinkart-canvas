"use client";

import { useState } from "react";

type Props = {
  enabled: boolean;
};

export function TwoFactorCard({ enabled }: Props) {
  const [isEnabled, setIsEnabled] = useState(enabled);
  const [secret, setSecret] = useState<string | null>(null);
  const [otpauthUrl, setOtpauthUrl] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function setup() {
    setPending(true);
    setError(null);
    setSuccess(null);
    const res = await fetch("/api/auth/2fa/setup", { method: "POST" });
    const body = (await res.json().catch(() => ({}))) as { error?: string; secret?: string; otpauthUrl?: string };
    setPending(false);
    if (!res.ok || !body.secret || !body.otpauthUrl) {
      setError(body.error ?? "Failed to setup 2FA.");
      return;
    }
    setSecret(body.secret);
    setOtpauthUrl(body.otpauthUrl);
    setSuccess("2FA secret generated. Add it to your authenticator app and verify code.");
  }

  async function enable() {
    setPending(true);
    setError(null);
    setSuccess(null);
    const res = await fetch("/api/auth/2fa/enable", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code }),
    });
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    setPending(false);
    if (!res.ok) {
      setError(body.error ?? "Failed to enable 2FA.");
      return;
    }
    setIsEnabled(true);
    setSecret(null);
    setOtpauthUrl(null);
    setCode("");
    setSuccess("2FA enabled successfully.");
  }

  async function disable() {
    setPending(true);
    setError(null);
    setSuccess(null);
    const res = await fetch("/api/auth/2fa/disable", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code }),
    });
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    setPending(false);
    if (!res.ok) {
      setError(body.error ?? "Failed to disable 2FA.");
      return;
    }
    setIsEnabled(false);
    setSecret(null);
    setOtpauthUrl(null);
    setCode("");
    setSuccess("2FA disabled.");
  }

  return (
    <section className="rounded-xl border border-zinc-200 p-4">
      <h2 className="text-lg font-semibold">Two-Factor Authentication</h2>
      <p className="mt-1 text-sm text-zinc-600">Status: {isEnabled ? "Enabled" : "Disabled"}</p>

      {secret && (
        <div className="mt-3 rounded-md border border-zinc-200 bg-zinc-50 p-3 text-xs text-zinc-700">
          <p className="font-medium">Secret</p>
          <p className="mt-1 break-all">{secret}</p>
          {otpauthUrl && (
            <p className="mt-2 break-all">
              OTP Auth URL: <span className="font-mono">{otpauthUrl}</span>
            </p>
          )}
        </div>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        {!isEnabled && (
          <button
            type="button"
            onClick={() => void setup()}
            disabled={pending}
            className="rounded-md border border-zinc-300 px-3 py-2 text-sm disabled:opacity-60"
          >
            Generate 2FA Secret
          </button>
        )}
      </div>

      {(secret || isEnabled) && (
        <div className="mt-3 space-y-2">
          <input
            className="w-full rounded-md border border-zinc-300 px-3 py-2"
            placeholder="Enter 6-digit authenticator code"
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
          <div className="flex flex-wrap gap-2">
            {!isEnabled && (
              <button
                type="button"
                onClick={() => void enable()}
                disabled={pending || !code}
                className="rounded-md bg-black px-3 py-2 text-sm text-white disabled:opacity-60"
              >
                Verify & Enable 2FA
              </button>
            )}
            {isEnabled && (
              <button
                type="button"
                onClick={() => void disable()}
                disabled={pending || !code}
                className="rounded-md border border-red-300 px-3 py-2 text-sm text-red-600 disabled:opacity-60"
              >
                Disable 2FA
              </button>
            )}
          </div>
        </div>
      )}

      {error && <p className="mt-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      {success && <p className="mt-3 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{success}</p>}
    </section>
  );
}
