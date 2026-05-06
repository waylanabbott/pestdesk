"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

interface FieldRoutesSectionProps {
  companyId: string;
  initialSubdomain: string | null;
  initialApiKey: string | null;
  initialApiToken: string | null;
  isConnected: boolean;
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

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>FieldRoutes (PestRoutes) Integration</CardTitle>
          {connected ? (
            <Badge className="bg-green-100 text-green-700">Connected</Badge>
          ) : (
            <Badge variant="outline">Not connected</Badge>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">
          Connect your FieldRoutes account to sync leads, customers, and
          appointments automatically. Get your API credentials from FieldRoutes
          Admin → API Keys.
        </p>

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
