"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface BillingSectionProps {
  currentPlan: string;
  hasSubscription: boolean;
  hasCustomer: boolean;
}

const plans = [
  { key: "starter", label: "Starter", price: 99 },
  { key: "pro", label: "Pro", price: 199 },
  { key: "business", label: "Business", price: 349 },
] as const;

export function BillingSection({
  currentPlan,
  hasSubscription,
  hasCustomer,
}: BillingSectionProps) {
  const [loading, setLoading] = useState<string | null>(null);

  async function handleCheckout(plan: string) {
    setLoading(plan);
    try {
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan }),
      });
      const data = await res.json();
      if (data.url) {
        window.location.href = data.url;
      }
    } catch (err) {
      console.error("Checkout error:", err);
    } finally {
      setLoading(null);
    }
  }

  async function handlePortal() {
    setLoading("portal");
    try {
      const res = await fetch("/api/billing/portal", { method: "POST" });
      const data = await res.json();
      if (data.url) {
        window.location.href = data.url;
      }
    } catch (err) {
      console.error("Portal error:", err);
    } finally {
      setLoading(null);
    }
  }

  const currentIdx = plans.findIndex((p) => p.key === currentPlan);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Billing</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center gap-3">
          <p className="text-sm text-muted-foreground">Current plan:</p>
          <Badge variant="secondary" className="capitalize">
            {currentPlan}
          </Badge>
          {hasSubscription && (
            <Badge variant="outline" className="text-green-600">
              Active
            </Badge>
          )}
          {!hasSubscription && (
            <Badge variant="outline" className="text-amber-600">
              Trial / No subscription
            </Badge>
          )}
        </div>

        <div className="flex flex-wrap gap-3">
          {!hasSubscription &&
            plans.map((plan) => (
              <Button
                key={plan.key}
                variant={plan.key === "pro" ? "default" : "outline"}
                onClick={() => handleCheckout(plan.key)}
                disabled={loading !== null}
              >
                {loading === plan.key
                  ? "Redirecting..."
                  : `${plan.label} — $${plan.price}/mo`}
              </Button>
            ))}

          {hasSubscription &&
            plans
              .filter((_, i) => i > currentIdx)
              .map((plan) => (
                <Button
                  key={plan.key}
                  variant="default"
                  onClick={() => handleCheckout(plan.key)}
                  disabled={loading !== null}
                >
                  {loading === plan.key
                    ? "Redirecting..."
                    : `Upgrade to ${plan.label} ($${plan.price}/mo)`}
                </Button>
              ))}

          {hasCustomer && (
            <Button
              variant="outline"
              onClick={handlePortal}
              disabled={loading !== null}
            >
              {loading === "portal"
                ? "Redirecting..."
                : "Manage Subscription"}
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
