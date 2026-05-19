"use client";

import { useState } from "react";
import { loadStripe } from "@stripe/stripe-js";
import {
  Elements,
  PaymentElement,
  useStripe,
  useElements,
} from "@stripe/react-stripe-js";
import { Loader2, CheckCircle2 } from "lucide-react";

function CheckoutForm({ amount }: { amount: number }) {
  const stripe = useStripe();
  const elements = useElements();
  const [processing, setProcessing] = useState(false);
  const [paid, setPaid] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!stripe || !elements) return;

    setProcessing(true);
    setError(null);

    const result = await stripe.confirmPayment({
      elements,
      confirmParams: {
        return_url: window.location.href,
      },
      redirect: "if_required",
    });

    if (result.error) {
      setError(result.error.message ?? "Payment failed");
      setProcessing(false);
    } else if (
      result.paymentIntent?.status === "succeeded" ||
      result.paymentIntent?.status === "processing"
    ) {
      setPaid(true);
    }
  }

  if (paid) {
    return (
      <div className="flex flex-col items-center gap-2 py-4 text-primary">
        <CheckCircle2 className="size-8" />
        <p className="font-medium">Payment Successful!</p>
        <p className="text-sm text-muted-foreground">Thank you for your payment.</p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <PaymentElement />
      {error && (
        <p role="alert" className="text-sm text-red-600">{error}</p>
      )}
      <button
        type="submit"
        disabled={processing || !stripe}
        className="w-full rounded-md bg-primary px-4 py-3 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
      >
        {processing ? (
          <span className="flex items-center justify-center gap-2">
            <Loader2 className="size-4 motion-safe:animate-spin" />
            Processing...
          </span>
        ) : (
          `Pay $${amount.toFixed(2)}`
        )}
      </button>
    </form>
  );
}

export function PaymentForm({
  paymentToken,
  amount,
  connectedAccountId,
  companyName,
}: {
  paymentToken: string;
  amount: number;
  connectedAccountId: string;
  companyName: string;
}) {
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stripePromise] = useState(() => {
    const pk = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
    if (!pk) return null;
    return loadStripe(pk, { stripeAccount: connectedAccountId });
  });

  async function initPayment() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/pay/create-payment-intent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paymentToken }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to initialize payment");
        return;
      }
      setClientSecret(data.clientSecret);
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  if (!stripePromise) {
    return (
      <p className="text-sm text-muted-foreground text-center py-4">
        Online payments are not available at this time. Please contact{" "}
        {companyName} directly.
      </p>
    );
  }

  if (!clientSecret) {
    return (
      <div className="space-y-3">
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        <button
          onClick={initPayment}
          disabled={loading}
          className="w-full rounded-md bg-primary px-4 py-3 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
        >
          {loading ? (
            <span className="flex items-center justify-center gap-2">
              <Loader2 className="size-4 motion-safe:animate-spin" />
              Loading...
            </span>
          ) : (
            `Pay $${amount.toFixed(2)}`
          )}
        </button>
      </div>
    );
  }

  return (
    <Elements
      stripe={stripePromise}
      options={{ clientSecret, appearance: { theme: "stripe" } }}
    >
      <CheckoutForm amount={amount} />
    </Elements>
  );
}
