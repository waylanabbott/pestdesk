"use client";

import { useState } from "react";
import { loadStripe } from "@stripe/stripe-js";
import {
  Elements,
  CardElement,
  useStripe,
  useElements,
} from "@stripe/react-stripe-js";
import { Button } from "@/components/ui/button";
import { CreditCard, Loader2, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";

interface CardOnFileFormProps {
  customerId: string;
  hasCard: boolean;
  cardBrand?: string | null;
  cardLast4?: string | null;
  onCardSaved?: (card: { brand: string; last4: string }) => void;
}

function CardForm({
  customerId,
  onCardSaved,
}: {
  customerId: string;
  onCardSaved?: (card: { brand: string; last4: string }) => void;
}) {
  const stripe = useStripe();
  const elements = useElements();
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!stripe || !elements) return;

    setSaving(true);
    try {
      const res = await fetch(`/api/customers/${customerId}/setup-intent`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Failed to create setup");
        return;
      }

      const result = await stripe.confirmCardSetup(data.clientSecret, {
        payment_method: { card: elements.getElement(CardElement)! },
      });

      if (result.error) {
        toast.error(result.error.message ?? "Card setup failed");
        return;
      }

      const confirmRes = await fetch(
        `/api/customers/${customerId}/confirm-card`,
        { method: "POST" }
      );
      const confirmData = await confirmRes.json();

      if (confirmRes.ok) {
        toast.success("Card saved");
        onCardSaved?.({
          brand: confirmData.card_brand ?? "Card",
          last4: confirmData.card_last4 ?? "****",
        });
      } else {
        toast.error(confirmData.error ?? "Failed to save card details");
      }
    } catch {
      toast.error("Something went wrong");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <div className="rounded-md border p-3">
        <CardElement
          options={{
            style: {
              base: {
                fontSize: "14px",
                color: "#1a1a1a",
                "::placeholder": { color: "#a3a3a3" },
              },
            },
          }}
        />
      </div>
      <Button type="submit" size="sm" disabled={saving || !stripe}>
        {saving ? (
          <>
            <Loader2 className="mr-1.5 size-4 animate-spin" />
            Saving...
          </>
        ) : (
          <>
            <CreditCard className="mr-1.5 size-4" />
            Save Card
          </>
        )}
      </Button>
    </form>
  );
}

export function CardOnFileForm({
  customerId,
  hasCard,
  cardBrand,
  cardLast4,
  onCardSaved,
}: CardOnFileFormProps) {
  const [showForm, setShowForm] = useState(false);
  const [savedCard, setSavedCard] = useState(
    hasCard ? { brand: cardBrand ?? "Card", last4: cardLast4 ?? "****" } : null
  );
  const [stripePromise, setStripePromise] = useState<ReturnType<
    typeof loadStripe
  > | null>(null);

  async function handleAddCard() {
    setShowForm(true);

    if (!stripePromise) {
      const res = await fetch(`/api/customers/${customerId}/setup-intent`, {
        method: "POST",
      });
      const data = await res.json();

      if (!res.ok) {
        toast.error(data.error ?? "Cannot set up card");
        setShowForm(false);
        return;
      }

      const pk = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
      if (!pk) {
        toast.error("Stripe not configured");
        setShowForm(false);
        return;
      }

      setStripePromise(
        loadStripe(pk, { stripeAccount: data.connectedAccountId })
      );
    }
  }

  if (savedCard && !showForm) {
    return (
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <CheckCircle2 className="size-4 text-green-600" />
          <span className="text-sm">
            {savedCard.brand} ending in {savedCard.last4}
          </span>
        </div>
        <Button size="sm" variant="outline" onClick={handleAddCard}>
          Replace
        </Button>
      </div>
    );
  }

  if (!showForm) {
    return (
      <div className="flex items-center justify-between">
        <span className="text-sm text-muted-foreground">No card on file</span>
        <Button size="sm" variant="outline" className="pointer-coarse:h-11 pointer-coarse:px-3" onClick={handleAddCard}>
          <CreditCard className="mr-1.5 size-4" /> Add Card
        </Button>
      </div>
    );
  }

  if (!stripePromise) {
    return (
      <div className="flex items-center gap-2 py-2 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" /> Loading...
      </div>
    );
  }

  return (
    <Elements stripe={stripePromise}>
      <CardForm
        customerId={customerId}
        onCardSaved={(card) => {
          setSavedCard(card);
          setShowForm(false);
          onCardSaved?.(card);
        }}
      />
    </Elements>
  );
}
