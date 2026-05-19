"use client";

import { useState } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";

interface SigningFormProps {
  agreementId: string;
  signingToken: string;
}

export function SigningForm({ agreementId, signingToken }: SigningFormProps) {
  const [name, setName] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [signing, setSigning] = useState(false);
  const [signed, setSigned] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSign() {
    if (!name.trim() || !agreed) return;
    setSigning(true);
    setError(null);

    try {
      const res = await fetch(`/api/service-agreements/${agreementId}/sign`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          signing_token: signingToken,
          signed_by_name: name.trim(),
        }),
      });

      if (res.ok) {
        setSigned(true);
      } else {
        const data = await res.json();
        setError(data.error || "Failed to sign. Please try again.");
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSigning(false);
    }
  }

  if (signed) {
    return (
      <div className="rounded-xl bg-card p-8 shadow-sm text-center">
        <div className="mx-auto mb-4 flex size-16 items-center justify-center rounded-full bg-primary/10">
          <CheckCircle2 className="size-8 text-primary" />
        </div>
        <h2 className="text-xl font-semibold">Agreement Signed</h2>
        <p className="mt-2 text-muted-foreground">
          Thank you, {name}. Your signed agreement has been recorded.
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          {new Date().toLocaleString("en-US", {
            month: "long",
            day: "numeric",
            year: "numeric",
            hour: "numeric",
            minute: "2-digit",
          })}
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-xl bg-card p-6 shadow-sm sm:p-8">
      <h2 className="text-lg font-semibold">Sign Agreement</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Type your full name below to sign this agreement electronically.
      </p>

      <div className="mt-4 space-y-4">
        <div>
          <label
            htmlFor="sig-name"
            className="block text-sm font-medium text-foreground"
          >
            Full Legal Name
          </label>
          <input
            id="sig-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="mt-1 block w-full rounded-lg border border-border px-3 py-2 text-lg shadow-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            placeholder="John Smith"
          />
          {name.trim() && (
            <p
              className="mt-2 text-2xl italic text-foreground"
              style={{ fontFamily: "var(--font-signature), cursive" }}
            >
              {name}
            </p>
          )}
        </div>

        <label className="flex items-start gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={agreed}
            onChange={(e) => setAgreed(e.target.checked)}
            className="mt-0.5 size-4 rounded border-border text-primary focus:ring-primary"
          />
          <span className="text-sm text-foreground">
            I have read and agree to the terms of this service agreement. I
            understand that typing my name above constitutes a legally binding
            electronic signature.
          </span>
        </label>

        {error && (
          <p role="alert" className="text-sm text-red-600">{error}</p>
        )}

        <button
          onClick={handleSign}
          disabled={signing || !name.trim() || !agreed}
          className="w-full rounded-lg bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground shadow-sm hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
        >
          {signing ? (
            <Loader2 className="size-4 motion-safe:animate-spin" />
          ) : (
            <CheckCircle2 className="size-4" />
          )}
          Sign Agreement
        </button>

        <p className="text-center text-xs text-muted-foreground">
          Your signature, IP address, and timestamp will be recorded for
          verification purposes.
        </p>
      </div>
    </div>
  );
}
