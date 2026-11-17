"use client";

import { useState, useEffect } from "react";
import { usePathname } from "next/navigation";

const CONSENT_KEY = "pestdesk_cookie_consent";

export function CookieConsent() {
  const pathname = usePathname();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!localStorage.getItem(CONSENT_KEY)) {
      setVisible(true);
    }
  }, []);

  function accept() {
    localStorage.setItem(CONSENT_KEY, "accepted");
    setVisible(false);
  }

  function decline() {
    localStorage.setItem(CONSENT_KEY, "essential-only");
    setVisible(false);
  }

  // The chat widget is embedded in other companies' sites and stores nothing
  // but its own session, so the bar has no place there (it covered Send).
  if (!visible || pathname.startsWith("/widget")) return null;

  return (
    <div
      role="dialog"
      aria-label="Cookie consent"
      className="fixed bottom-0 left-0 right-0 z-[9999] border-t bg-white px-4 py-4 shadow-lg sm:flex sm:items-center sm:justify-between sm:gap-4 sm:px-6"
    >
      <p className="text-sm text-gray-700">
        We use cookies for authentication and to improve your experience. By
        continuing, you agree to our{" "}
        <a href="/privacy" className="underline text-primary">
          Privacy Policy
        </a>
        .
      </p>
      <div className="mt-3 flex gap-2 sm:mt-0 sm:shrink-0">
        <button
          onClick={decline}
          className="rounded-md border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
        >
          Essential Only
        </button>
        <button
          onClick={accept}
          className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
        >
          Accept All
        </button>
      </div>
    </div>
  );
}
