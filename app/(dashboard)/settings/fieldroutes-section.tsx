"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Loader2,
  Download,
  CheckCircle2,
  Users,
  Calendar,
  FileText,
  ClipboardList,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { toast } from "sonner";

interface FieldRoutesSectionProps {
  companyId: string;
  initialSubdomain: string | null;
  initialApiKey: string | null;
  initialApiToken: string | null;
  isConnected: boolean;
}

interface ImportResult {
  customers: { imported: number; skipped: number };
  servicePlans: { imported: number; skipped: number };
  visits: { imported: number; skipped: number };
  invoices: { imported: number; skipped: number };
}

export function FieldRoutesSection({
  companyId,
  initialSubdomain,
  initialApiKey,
  initialApiToken,
  isConnected: initialConnected,
}: FieldRoutesSectionProps) {
  const [subdomain, setSubdomain] = useState(initialSubdomain ?? "");
  const [apiKey, setApiKey] = useState(initialApiKey ?? "");
  const [apiToken, setApiToken] = useState(initialApiToken ?? "");
  const [saving, setSaving] = useState(false);
  const [connected, setConnected] = useState(initialConnected);
  const [officeName, setOfficeName] = useState<string | null>(null);
  const [showCredentials, setShowCredentials] = useState(!initialConnected);

  const [showTransfer, setShowTransfer] = useState(false);
  const [transferring, setTransferring] = useState(false);
  const [transferResult, setTransferResult] = useState<ImportResult | null>(
    null
  );
  const [transferCustomers, setTransferCustomers] = useState(true);
  const [transferPlans, setTransferPlans] = useState(true);
  const [transferVisits, setTransferVisits] = useState(true);
  const [transferInvoices, setTransferInvoices] = useState(true);

  async function handleSave() {
    setSaving(true);
    try {
      const res = await fetch("/api/fieldroutes/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          company_id: companyId,
          subdomain: subdomain.trim(),
          api_key: apiKey.trim(),
          api_token: apiToken.trim(),
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        toast.error(data.error ?? "Failed to save");
        return;
      }

      if (data.connected) {
        setConnected(true);
        setOfficeName(data.officeName ?? null);
        setShowCredentials(false);
        toast.success(
          `Connected to FieldRoutes${data.officeName ? ` — ${data.officeName}` : ""}`
        );
      } else {
        setConnected(false);
        toast.error(
          data.connectionError ??
            "Could not connect. Double-check your credentials."
        );
      }
    } catch {
      toast.error("Failed to save");
    } finally {
      setSaving(false);
    }
  }

  async function handleTransfer() {
    setTransferring(true);
    setTransferResult(null);
    try {
      const res = await fetch("/api/fieldroutes/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          company_id: companyId,
          customers: transferCustomers,
          service_plans: transferPlans,
          visits: transferVisits,
          invoices: transferInvoices,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        toast.error(data.error ?? "Transfer failed");
        return;
      }

      setTransferResult(data);
      const total =
        data.customers.imported +
        data.servicePlans.imported +
        data.visits.imported +
        data.invoices.imported;
      toast.success(`Transferred ${total} records from FieldRoutes`);
    } catch {
      toast.error("Transfer failed — network error");
    } finally {
      setTransferring(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>Transfer from FieldRoutes</CardTitle>
          {connected ? (
            <Badge className="bg-green-100 text-green-700">
              Connected{officeName ? ` — ${officeName}` : ""}
            </Badge>
          ) : (
            <Badge variant="outline">Not connected</Badge>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">
          Switching from FieldRoutes? Transfer all your customers, service
          plans, and billing history to PestDesk in one click.
        </p>

        {/* Connected state — show transfer button prominently */}
        {connected && (
          <div className="rounded-lg border border-green-200 bg-green-50 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-green-900">
                  Your FieldRoutes account is connected
                </p>
                <p className="text-xs text-green-700 mt-0.5">
                  Ready to transfer your data to PestDesk
                </p>
              </div>
              <Dialog open={showTransfer} onOpenChange={setShowTransfer}>
                <DialogTrigger className="inline-flex items-center justify-center gap-1.5 rounded-md bg-green-700 px-4 py-2 text-sm font-medium text-white hover:bg-green-800">
                  <Download className="size-4" /> Transfer Data
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Transfer from FieldRoutes</DialogTitle>
                  </DialogHeader>
                  <p className="text-sm text-muted-foreground">
                    Choose what to bring over. Records already transferred will
                    be skipped automatically.
                  </p>

                  <div className="space-y-3 py-2">
                    <label className="flex items-center gap-3 cursor-pointer rounded-lg border p-3 hover:bg-muted/50">
                      <input
                        type="checkbox"
                        checked={transferCustomers}
                        onChange={(e) => setTransferCustomers(e.target.checked)}
                        className="size-4 rounded border-gray-300"
                        disabled={transferring}
                      />
                      <Users className="size-4 text-muted-foreground" />
                      <div>
                        <span className="text-sm font-medium">Customers</span>
                        <p className="text-xs text-muted-foreground">
                          Names, phone numbers, emails, addresses
                        </p>
                      </div>
                    </label>

                    <label className="flex items-center gap-3 cursor-pointer rounded-lg border p-3 hover:bg-muted/50">
                      <input
                        type="checkbox"
                        checked={transferPlans}
                        onChange={(e) => setTransferPlans(e.target.checked)}
                        className="size-4 rounded border-gray-300"
                        disabled={transferring}
                      />
                      <ClipboardList className="size-4 text-muted-foreground" />
                      <div>
                        <span className="text-sm font-medium">
                          Service Plans
                        </span>
                        <p className="text-xs text-muted-foreground">
                          Subscriptions, pricing, service frequency
                        </p>
                      </div>
                    </label>

                    <label className="flex items-center gap-3 cursor-pointer rounded-lg border p-3 hover:bg-muted/50">
                      <input
                        type="checkbox"
                        checked={transferVisits}
                        onChange={(e) => setTransferVisits(e.target.checked)}
                        className="size-4 rounded border-gray-300"
                        disabled={transferring}
                      />
                      <Calendar className="size-4 text-muted-foreground" />
                      <div>
                        <span className="text-sm font-medium">
                          Service History
                        </span>
                        <p className="text-xs text-muted-foreground">
                          Completed and scheduled visits from the last 12 months
                        </p>
                      </div>
                    </label>

                    <label className="flex items-center gap-3 cursor-pointer rounded-lg border p-3 hover:bg-muted/50">
                      <input
                        type="checkbox"
                        checked={transferInvoices}
                        onChange={(e) => setTransferInvoices(e.target.checked)}
                        className="size-4 rounded border-gray-300"
                        disabled={transferring}
                      />
                      <FileText className="size-4 text-muted-foreground" />
                      <div>
                        <span className="text-sm font-medium">Invoices</span>
                        <p className="text-xs text-muted-foreground">
                          Billing history, amounts, payment status
                        </p>
                      </div>
                    </label>
                  </div>

                  {transferResult && (
                    <div className="rounded-lg border bg-muted/50 p-3 space-y-1.5">
                      <div className="flex items-center gap-1.5 text-sm font-medium text-green-700">
                        <CheckCircle2 className="size-4" /> Transfer Complete
                      </div>
                      <div className="grid grid-cols-2 gap-1 text-xs text-muted-foreground">
                        <span>
                          Customers: {transferResult.customers.imported} new,{" "}
                          {transferResult.customers.skipped} skipped
                        </span>
                        <span>
                          Plans: {transferResult.servicePlans.imported} new,{" "}
                          {transferResult.servicePlans.skipped} skipped
                        </span>
                        <span>
                          Visits: {transferResult.visits.imported} new,{" "}
                          {transferResult.visits.skipped} skipped
                        </span>
                        <span>
                          Invoices: {transferResult.invoices.imported} new,{" "}
                          {transferResult.invoices.skipped} skipped
                        </span>
                      </div>
                    </div>
                  )}

                  <Button
                    onClick={handleTransfer}
                    disabled={
                      transferring ||
                      (!transferCustomers &&
                        !transferPlans &&
                        !transferVisits &&
                        !transferInvoices)
                    }
                    className="w-full"
                  >
                    {transferring ? (
                      <>
                        <Loader2 className="mr-1.5 size-4 animate-spin" />
                        Transferring — this may take a minute...
                      </>
                    ) : (
                      <>
                        <Download className="mr-1.5 size-4" />
                        Start Transfer
                      </>
                    )}
                  </Button>

                  <p className="text-xs text-muted-foreground text-center">
                    Reads from FieldRoutes — nothing is changed on their end.
                    Safe to run multiple times.
                  </p>
                </DialogContent>
              </Dialog>
            </div>

            <p className="text-xs text-green-700">
              <strong>Note:</strong> Payment methods (credit cards) cannot be
              transferred between systems. Customers will need to add their card
              to PestDesk — this happens automatically when they sign a service
              agreement.
            </p>
          </div>
        )}

        {/* Credential instructions — shown when not connected */}
        {!connected && (
          <div className="rounded-lg border border-blue-200 bg-blue-50 p-4 space-y-2.5">
            <p className="text-sm font-medium text-blue-900">
              How to get your API credentials
            </p>
            <ol className="text-sm text-blue-800 space-y-1.5 list-decimal list-inside">
              <li>
                Email <strong>support@fieldroutes.com</strong> or call{" "}
                <strong>(404) 800-7378 ext. 2</strong>
              </li>
              <li>
                Ask them to enable the{" "}
                <strong>free Read-Write API tier</strong> for your account
              </li>
              <li>
                They&apos;ll send you an <strong>Authentication Key</strong> and{" "}
                <strong>Authentication Token</strong>
              </li>
            </ol>
            <p className="text-xs text-blue-700">
              The free tier includes 50 API requests per day — more than enough
              to transfer all your data.
            </p>
          </div>
        )}

        {/* Credentials form — collapsible when connected */}
        {connected && (
          <button
            onClick={() => setShowCredentials(!showCredentials)}
            className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
          >
            {showCredentials ? (
              <ChevronUp className="size-3" />
            ) : (
              <ChevronDown className="size-3" />
            )}
            {showCredentials ? "Hide" : "Edit"} API credentials
          </button>
        )}

        {(showCredentials || !connected) && (
          <div className="space-y-3">
            <div className="space-y-2">
              <Label htmlFor="fr-subdomain">
                FieldRoutes Login URL
              </Label>
              <div className="flex items-center gap-1">
                <Input
                  id="fr-subdomain"
                  placeholder="yourcompany"
                  value={subdomain}
                  onChange={(e) => setSubdomain(e.target.value)}
                />
                <span className="shrink-0 text-sm text-muted-foreground">
                  .pestroutes.com
                </span>
              </div>
              <p className="text-xs text-muted-foreground">
                The part before &quot;.pestroutes.com&quot; in your login URL
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="fr-key">Authentication Key</Label>
              <Input
                id="fr-key"
                type="password"
                placeholder="Provided by FieldRoutes support"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="fr-token">Authentication Token</Label>
              <Input
                id="fr-token"
                type="password"
                placeholder="Provided by FieldRoutes support"
                value={apiToken}
                onChange={(e) => setApiToken(e.target.value)}
              />
            </div>

            <Button
              onClick={handleSave}
              disabled={saving || !subdomain || !apiKey || !apiToken}
            >
              {saving && <Loader2 className="mr-1.5 size-4 animate-spin" />}
              {connected ? "Update & Reconnect" : "Save"}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
