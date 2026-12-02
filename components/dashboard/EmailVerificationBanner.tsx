"use client";

import { useState, useSyncExternalStore } from "react";
import { MailWarning } from "lucide-react";

// The verify link lands on /dashboard?email_verified=1 (or =invalid). Read on
// the client only, so server and first client render agree.
const noSubscribe = () => () => {};
const readLinkParam = () => new URLSearchParams(window.location.search).get("email_verified");

// Shown until the owner confirms their email. Texts, invoices, contracts,
// billing and phone numbers stay locked until then.
export function EmailVerificationBanner({ verified }: { verified: boolean }) {
  const linkParam = useSyncExternalStore(noSubscribe, readLinkParam, () => null);
  const linkResult = linkParam === "1" ? "ok" : linkParam === "invalid" ? "invalid" : null;
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [error, setError] = useState<string | null>(null);

  async function resend() {
    setStatus("sending");
    setError(null);
    try {
      const res = await fetch("/api/account/resend-verification", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setStatus("error");
        setError(data.error || "Could not send the email.");
        return;
      }
      setStatus("sent");
    } catch {
      setStatus("error");
      setError("Network error. Please try again.");
    }
  }

  if (linkResult === "ok") {
    return (
      <div role="status" className="border-b border-primary/20 bg-primary/5 px-4 py-1.5 text-sm text-primary">
        Email confirmed. Texts, invoices and billing are unlocked.
      </div>
    );
  }
  if (verified) return null;

  return (
    <div role="status" className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-200 bg-amber-50 px-4 py-1.5 text-sm text-amber-900">
      <div className="flex items-center gap-2">
        <MailWarning className="size-3.5" aria-hidden="true" />
        <span>
          {linkResult === "invalid"
            ? "That confirmation link is invalid or expired. Send a new one."
            : "Confirm your email to send texts, invoices and contracts, manage billing or buy a phone number."}
          {status === "sent" && " Check your inbox."}
          {status === "error" && error && ` ${error}`}
        </span>
      </div>
      <button
        type="button"
        onClick={resend}
        disabled={status === "sending" || status === "sent"}
        className="rounded-md px-2.5 py-1 text-xs font-medium hover:bg-amber-100 transition-colors disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
      >
        {status === "sending" ? "Sending…" : status === "sent" ? "Sent" : "Resend email"}
      </button>
    </div>
  );
}
