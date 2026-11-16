"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Loader2, ExternalLink, CreditCard, AlertCircle } from "lucide-react";
import { toast } from "sonner";

interface StripeConnectSectionProps {
  connectAccountId: string | null;
  chargesEnabled: boolean;
  payoutsEnabled: boolean;
}

export function StripeConnectSection({
  connectAccountId: initialAccountId,
  chargesEnabled: initialChargesEnabled,
  payoutsEnabled: initialPayoutsEnabled,
}: StripeConnectSectionProps) {
  const [loading, setLoading] = useState(false);
  const [accountId, setAccountId] = useState(initialAccountId);
  const [chargesEnabled, setChargesEnabled] = useState(initialChargesEnabled);
  const [payoutsEnabled, setPayoutsEnabled] = useState(initialPayoutsEnabled);
  const [detailsSubmitted, setDetailsSubmitted] = useState(
    initialChargesEnabled || initialPayoutsEnabled
  );

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("stripe") === "complete" && accountId) {
      checkStatus();
    }
  }, []);

  async function checkStatus() {
    try {
      const res = await fetch("/api/stripe-connect/status");
      const data = await res.json();
      if (data.connected) {
        setChargesEnabled(data.chargesEnabled);
        setPayoutsEnabled(data.payoutsEnabled);
        setDetailsSubmitted(data.detailsSubmitted);
        if (data.chargesEnabled) {
          toast.success("Stripe connected — you can now accept payments!");
        }
      }
    } catch {}
  }

  async function handleConnect() {
    setLoading(true);
    try {
      const res = await fetch("/api/stripe-connect/onboard", {
        method: "POST",
      });
      const data = await res.json();
      if (data.url) {
        window.location.href = data.url;
      } else {
        toast.error(data.error ?? "Failed to start onboarding");
        setLoading(false);
      }
    } catch {
      toast.error("Failed to connect — try again");
      setLoading(false);
    }
  }

  async function handleDashboard() {
    setLoading(true);
    try {
      const res = await fetch("/api/stripe-connect/dashboard", {
        method: "POST",
      });
      const data = await res.json();
      if (data.url) {
        window.open(data.url, "_blank");
      } else {
        toast.error("Could not open dashboard");
      }
    } catch {
      toast.error("Failed to open dashboard");
    } finally {
      setLoading(false);
    }
  }

  const isFullyConnected = chargesEnabled && payoutsEnabled;
  const isPartial = accountId && !isFullyConnected;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <CreditCard className="size-5" />
            Payment Processing
          </CardTitle>
          {isFullyConnected ? (
            <Badge className="bg-green-100 text-green-700">Connected</Badge>
          ) : isPartial ? (
            <Badge className="bg-yellow-100 text-yellow-700">
              Setup incomplete
            </Badge>
          ) : (
            <Badge variant="outline">Not connected</Badge>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {isFullyConnected ? (
          <div className="rounded-lg border border-green-200 bg-green-50 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-green-900">
                  Stripe is connected
                </p>
                <p className="text-xs text-green-700 mt-0.5">
                  You can charge customers, send invoices, and accept online
                  payments
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                className="pointer-coarse:h-11 pointer-coarse:px-3"
                onClick={handleDashboard}
                disabled={loading}
              >
                {loading ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <>
                    Stripe Dashboard <ExternalLink className="ml-1 size-3" />
                  </>
                )}
              </Button>
            </div>

            <div className="flex gap-4 text-xs text-green-700">
              <span>
                Charges:{" "}
                <strong>{chargesEnabled ? "Enabled" : "Pending"}</strong>
              </span>
              <span>
                Payouts:{" "}
                <strong>{payoutsEnabled ? "Enabled" : "Pending"}</strong>
              </span>
            </div>
          </div>
        ) : isPartial ? (
          <div className="rounded-lg border border-yellow-200 bg-yellow-50 p-4 space-y-3">
            <div className="flex items-center gap-2">
              <AlertCircle className="size-4 text-yellow-700" />
              <p className="text-sm font-medium text-yellow-900">
                Finish setting up your Stripe account
              </p>
            </div>
            <p className="text-xs text-yellow-700">
              {detailsSubmitted
                ? "Stripe is reviewing your information. This usually takes a few minutes."
                : "Complete the Stripe onboarding to start accepting payments from your customers."}
            </p>
            <Button onClick={handleConnect} disabled={loading} size="sm" className="pointer-coarse:h-11 pointer-coarse:px-3">
              {loading ? (
                <Loader2 className="mr-1.5 size-4 animate-spin" />
              ) : (
                "Continue Setup"
              )}
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Connect Stripe to charge customers, send invoices with online
              payment links, and automatically collect payments when service is
              completed.
            </p>
            <div className="rounded-lg border p-4 space-y-2">
              <p className="text-sm font-medium">What you get:</p>
              <ul className="text-sm text-muted-foreground space-y-1">
                <li>- Charge cards on file for recurring service</li>
                <li>- Send invoices with a "Pay Now" button</li>
                <li>- Accept credit cards, Apple Pay, and Google Pay</li>
                <li>- Automatic invoicing when visits are completed</li>
              </ul>
            </div>
            <Button onClick={handleConnect} disabled={loading}>
              {loading ? (
                <>
                  <Loader2 className="mr-1.5 size-4 animate-spin" />
                  Connecting...
                </>
              ) : (
                "Connect Stripe"
              )}
            </Button>
            <p className="text-xs text-muted-foreground">
              You&apos;ll be redirected to Stripe to complete setup. Takes about
              5 minutes.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
