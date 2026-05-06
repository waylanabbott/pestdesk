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

export function BillingSection({
  currentPlan,
  hasSubscription,
  hasCustomer,
}: BillingSectionProps) {
  const [loading, setLoading] = useState<string | null>(null);

  async function handleCheckout(plan: "widget" | "full_site") {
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

  return (
    <Card>
      <CardHeader>
        <CardTitle>Billing</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center gap-3">
          <p className="text-sm text-muted-foreground">Current plan:</p>
          <Badge variant="secondary" className="capitalize">
            {currentPlan.replace("_", " ")}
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
          {!hasSubscription && (
            <>
              <Button
                variant="default"
                onClick={() => handleCheckout("widget")}
                disabled={loading !== null}
              >
                {loading === "widget"
                  ? "Redirecting..."
                  : "Subscribe — Widget ($149/mo)"}
              </Button>
              <Button
                variant="default"
                onClick={() => handleCheckout("full_site")}
                disabled={loading !== null}
              >
                {loading === "full_site"
                  ? "Redirecting..."
                  : "Subscribe — Full Site ($299/mo)"}
              </Button>
            </>
          )}

          {hasSubscription && currentPlan === "widget" && (
            <Button
              variant="default"
              onClick={() => handleCheckout("full_site")}
              disabled={loading !== null}
            >
              {loading === "full_site"
                ? "Redirecting..."
                : "Upgrade to Full Site ($299/mo)"}
            </Button>
          )}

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
