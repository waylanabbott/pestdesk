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
  const [testing, setTesting] = useState(false);
  const [connected, setConnected] = useState(initialConnected);

  const [showImport, setShowImport] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [importCustomers, setImportCustomers] = useState(true);
  const [importPlans, setImportPlans] = useState(true);
  const [importVisits, setImportVisits] = useState(true);
  const [importInvoices, setImportInvoices] = useState(true);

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
        toast.error(data.error ?? "Failed to save credentials");
        return;
      }

      setConnected(data.connected);
      if (data.connected) {
        toast.success(
          `Connected to FieldRoutes${data.officeName ? ` (${data.officeName})` : ""}`
        );
      } else {
        toast.error(
          `Credentials saved but connection test failed: ${data.connectionError ?? "unknown error"}`
        );
      }
    } catch {
      toast.error("Failed to connect");
    } finally {
      setSaving(false);
    }
  }

  async function handleTest() {
    setTesting(true);
    try {
      const res = await fetch("/api/fieldroutes/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ company_id: companyId }),
      });

      const data = await res.json();

      if (data.connected) {
        setConnected(true);
        toast.success(
          `Connection verified${data.officeName ? ` — ${data.officeName}` : ""}`
        );
      } else {
        setConnected(false);
        toast.error(`Connection failed: ${data.error ?? "unknown error"}`);
      }
    } catch {
      toast.error("Failed to test connection");
    } finally {
      setTesting(false);
    }
  }

  async function handleImport() {
    setImporting(true);
    setImportResult(null);
    try {
      const res = await fetch("/api/fieldroutes/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          company_id: companyId,
          customers: importCustomers,
          service_plans: importPlans,
          visits: importVisits,
          invoices: importInvoices,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        toast.error(data.error ?? "Import failed");
        return;
      }

      setImportResult(data);
      const total =
        data.customers.imported +
        data.servicePlans.imported +
        data.visits.imported +
        data.invoices.imported;
      toast.success(`Imported ${total} records from FieldRoutes`);
    } catch {
      toast.error("Import failed — network error");
    } finally {
      setImporting(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>Transfer from FieldRoutes</CardTitle>
          <div className="flex items-center gap-2">
            {connected && (
              <Dialog open={showImport} onOpenChange={setShowImport}>
                <DialogTrigger className="inline-flex items-center justify-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary/90">
                  <Download className="size-4" /> Transfer Data
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Transfer from FieldRoutes</DialogTitle>
                  </DialogHeader>
                  <p className="text-sm text-muted-foreground">
                    Move your existing data from FieldRoutes into PestDesk.
                    Records already transferred will be skipped automatically.
                  </p>

                  <div className="space-y-3 py-2">
                    <label className="flex items-center gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={importCustomers}
                        onChange={(e) => setImportCustomers(e.target.checked)}
                        className="size-4 rounded border-gray-300"
                        disabled={importing}
                      />
                      <Users className="size-4 text-muted-foreground" />
                      <span className="text-sm">Customers</span>
                    </label>

                    <label className="flex items-center gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={importPlans}
                        onChange={(e) => setImportPlans(e.target.checked)}
                        className="size-4 rounded border-gray-300"
                        disabled={importing}
                      />
                      <ClipboardList className="size-4 text-muted-foreground" />
                      <span className="text-sm">Service Plans</span>
                    </label>

                    <label className="flex items-center gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={importVisits}
                        onChange={(e) => setImportVisits(e.target.checked)}
                        className="size-4 rounded border-gray-300"
                        disabled={importing}
                      />
                      <Calendar className="size-4 text-muted-foreground" />
                      <span className="text-sm">
                        Service Visits (last 12 months)
                      </span>
                    </label>

                    <label className="flex items-center gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={importInvoices}
                        onChange={(e) => setImportInvoices(e.target.checked)}
                        className="size-4 rounded border-gray-300"
                        disabled={importing}
                      />
                      <FileText className="size-4 text-muted-foreground" />
                      <span className="text-sm">Invoices</span>
                    </label>
                  </div>

                  {importResult && (
                    <div className="rounded-lg border bg-muted/50 p-3 space-y-1.5">
                      <div className="flex items-center gap-1.5 text-sm font-medium text-green-700">
                        <CheckCircle2 className="size-4" /> Transfer Complete
                      </div>
                      <div className="grid grid-cols-2 gap-1 text-xs text-muted-foreground">
                        <span>
                          Customers: {importResult.customers.imported} new,{" "}
                          {importResult.customers.skipped} skipped
                        </span>
                        <span>
                          Plans: {importResult.servicePlans.imported} new,{" "}
                          {importResult.servicePlans.skipped} skipped
                        </span>
                        <span>
                          Visits: {importResult.visits.imported} new,{" "}
                          {importResult.visits.skipped} skipped
                        </span>
                        <span>
                          Invoices: {importResult.invoices.imported} new,{" "}
                          {importResult.invoices.skipped} skipped
                        </span>
                      </div>
                    </div>
                  )}

                  <Button
                    onClick={handleImport}
                    disabled={
                      importing ||
                      (!importCustomers &&
                        !importPlans &&
                        !importVisits &&
                        !importInvoices)
                    }
                    className="w-full"
                  >
                    {importing ? (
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
            )}
            {connected ? (
              <Badge className="bg-green-100 text-green-700">Connected</Badge>
            ) : (
              <Badge variant="outline">Not connected</Badge>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">
          Switching from FieldRoutes? Transfer all your customers, service
          plans, and billing history to PestDesk in one click.
        </p>

        {!connected && (
          <div className="rounded-lg border border-blue-200 bg-blue-50 p-4 space-y-2.5">
            <p className="text-sm font-medium text-blue-900">
              How to get your API credentials
            </p>
            <ol className="text-sm text-blue-800 space-y-1.5 list-decimal list-inside">
              <li>
                Email{" "}
                <strong>support@fieldroutes.com</strong> or call{" "}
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
              <li>
                Your <strong>subdomain</strong> is the part before
                &quot;.pestroutes.com&quot; in your login URL (e.g. if you log
                in at <em>abbott.pestroutes.com</em>, your subdomain is{" "}
                <em>abbott</em>)
              </li>
            </ol>
            <p className="text-xs text-blue-700">
              The free tier includes 50 API requests per day — more than enough
              to import all your data.
            </p>
          </div>
        )}

        <div className="space-y-3">
          <div className="space-y-2">
            <Label htmlFor="fr-subdomain">Subdomain</Label>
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
          </div>

          <div className="space-y-2">
            <Label htmlFor="fr-key">Authentication Key</Label>
            <Input
              id="fr-key"
              type="password"
              placeholder="Your API authentication key"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="fr-token">Authentication Token</Label>
            <Input
              id="fr-token"
              type="password"
              placeholder="Your API authentication token"
              value={apiToken}
              onChange={(e) => setApiToken(e.target.value)}
            />
          </div>
        </div>

        <div className="flex gap-2">
          <Button
            onClick={handleSave}
            disabled={saving || !subdomain || !apiKey || !apiToken}
          >
            {saving && <Loader2 className="mr-1.5 size-4 animate-spin" />}
            Save & Connect
          </Button>
          {connected && (
            <Button variant="outline" onClick={handleTest} disabled={testing}>
              {testing && <Loader2 className="mr-1.5 size-4 animate-spin" />}
              Test Connection
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
