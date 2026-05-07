"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Globe,
  MapPin,
  Phone,
  Clock,
  Building2,
  Check,
  Loader2,
  ExternalLink,
  Sparkles,
  ArrowRight,
  X,
  AlertTriangle,
} from "lucide-react";

interface BusinessHours {
  day: string;
  open: string;
  close: string;
}

interface Conflict {
  field: string;
  label: string;
  current: string | null;
  incoming: string | null;
  db_field: string;
}

interface ImportedData {
  company_name: string | null;
  phone: string | null;
  address: string | null;
  service_area: string[];
  hours: BusinessHours[];
  company_context: string | null;
  services_count?: number;
  source: "gbp" | "website";
  auto_applied: string[];
  conflicts: Conflict[];
}

interface ImportBusinessProps {
  companyId: string;
  hasGBP: boolean;
  hasWebsite: boolean;
  websiteUrl: string | null;
}

function formatTime(t: string) {
  const [h, m] = t.split(":").map(Number);
  const period = h >= 12 ? "PM" : "AM";
  const hour = h > 12 ? h - 12 : h === 0 ? 12 : h;
  return m === 0
    ? `${hour} ${period}`
    : `${hour}:${m.toString().padStart(2, "0")} ${period}`;
}

function truncate(s: string, len: number) {
  return s.length > len ? s.slice(0, len) + "…" : s;
}

export function ImportBusiness({
  companyId,
  hasGBP,
  hasWebsite,
  websiteUrl,
}: ImportBusinessProps) {
  const [url, setUrl] = useState(websiteUrl ?? "");
  const [scraping, setScraping] = useState(false);
  const [importingGBP, setImportingGBP] = useState(false);
  const [imported, setImported] = useState<ImportedData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [resolving, setResolving] = useState(false);

  async function handleScrape() {
    if (!url.trim()) return;
    setError(null);
    setScraping(true);

    try {
      let fullUrl = url.trim();
      if (!fullUrl.startsWith("http")) fullUrl = `https://${fullUrl}`;

      const res = await fetch("/api/scrape-website", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: fullUrl, company_id: companyId }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to scan website");
      }

      const data = await res.json();
      setImported({
        company_name: data.company_name ?? null,
        phone: data.phone ?? null,
        address: data.address ?? null,
        service_area: data.service_area ?? [],
        hours: data.hours ?? [],
        company_context: data.company_context ?? null,
        services_count: data.services?.length ?? 0,
        source: "website",
        auto_applied: data.auto_applied ?? [],
        conflicts: data.conflicts ?? [],
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to scan website");
    } finally {
      setScraping(false);
    }
  }

  async function handleGBPImport() {
    setError(null);
    setImportingGBP(true);

    try {
      const res = await fetch("/api/gbp/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to import from Google");
      }

      const data = await res.json();
      const profile = data.profile;
      setImported({
        company_name: profile.name ?? null,
        phone: profile.phone ?? null,
        address: profile.address ?? null,
        service_area: profile.service_area ?? [],
        hours: profile.hours ?? [],
        company_context: profile.description ?? null,
        source: "gbp",
        auto_applied: data.auto_applied ?? [],
        conflicts: data.conflicts ?? [],
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to import from Google"
      );
    } finally {
      setImportingGBP(false);
    }
  }

  async function resolveConflict(conflict: Conflict, accept: boolean) {
    if (accept) {
      setResolving(true);
      await fetch("/api/company/apply-import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          updates: { [conflict.db_field]: conflict.incoming },
        }),
      });
      setResolving(false);
    }

    // Remove this conflict from the list
    setImported((prev) =>
      prev
        ? {
            ...prev,
            conflicts: prev.conflicts.filter(
              (c) => c.field !== conflict.field
            ),
          }
        : prev
    );
  }

  const hasConflicts = (imported?.conflicts.length ?? 0) > 0;

  return (
    <div className="space-y-6">
      {/* Google Business Profile */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Building2 className="size-5" />
            Google Business Profile
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            Connect your Google Business Profile so we can train your AI agent
            on your service area, service hours, and other business information.
          </p>
        </CardHeader>
        <CardContent>
          {hasGBP ? (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Badge
                  variant="secondary"
                  className="gap-1 bg-green-100 text-green-800"
                >
                  <Check className="size-3" />
                  Connected
                </Badge>
              </div>
              <Button
                onClick={handleGBPImport}
                disabled={importingGBP}
                variant="outline"
              >
                {importingGBP ? (
                  <>
                    <Loader2 className="mr-2 size-4 animate-spin" />
                    Importing...
                  </>
                ) : (
                  <>
                    <Sparkles className="mr-2 size-4" />
                    Import Business Info
                  </>
                )}
              </Button>
            </div>
          ) : (
            <a href="/api/gbp/connect">
              <Button variant="outline" type="button">
                <ExternalLink className="mr-2 size-4" />
                Connect Google Business Profile
              </Button>
            </a>
          )}
        </CardContent>
      </Card>

      {/* Website Scan */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Globe className="size-5" />
            Scan Your Website
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            Enter your website URL and we&apos;ll auto-detect your services,
            pricing, hours, and service area.
          </p>
        </CardHeader>
        <CardContent>
          <div className="flex gap-2">
            <Input
              placeholder="www.yourcompany.com"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              className="flex-1"
            />
            <Button onClick={handleScrape} disabled={scraping || !url.trim()}>
              {scraping ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" />
                  Scanning...
                </>
              ) : (
                "Scan"
              )}
            </Button>
          </div>
        </CardContent>
      </Card>

      {error && <p className="text-sm text-destructive">{error}</p>}

      {/* Conflicts */}
      {imported && hasConflicts && (
        <Card className="border-amber-200 bg-amber-50/50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <AlertTriangle className="size-5 text-amber-600" />
              Review Changes
            </CardTitle>
            <p className="text-sm text-muted-foreground">
              Some imported info differs from what you&apos;ve already entered.
              Your manual input is kept unless you choose to update.
            </p>
          </CardHeader>
          <CardContent className="space-y-3">
            {imported.conflicts.map((conflict) => (
              <div
                key={conflict.field}
                className="rounded-lg border bg-background p-4 space-y-3"
              >
                <p className="text-sm font-medium">{conflict.label}</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  <div className="rounded-md border border-blue-200 bg-blue-50/50 p-3">
                    <p className="text-xs font-medium text-blue-700 mb-1">
                      Your current value
                    </p>
                    <p className="text-sm">
                      {conflict.field.includes("time")
                        ? formatTime(conflict.current!)
                        : truncate(conflict.current!, 120)}
                    </p>
                  </div>
                  <div className="rounded-md border border-amber-200 bg-amber-50/50 p-3">
                    <p className="text-xs font-medium text-amber-700 mb-1">
                      {imported.source === "gbp"
                        ? "From Google Business Profile"
                        : "From your website"}
                    </p>
                    <p className="text-sm">
                      {conflict.field.includes("time")
                        ? formatTime(conflict.incoming!)
                        : truncate(conflict.incoming!, 120)}
                    </p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => resolveConflict(conflict, true)}
                    disabled={resolving}
                  >
                    <ArrowRight className="mr-1.5 size-3" />
                    Use imported value
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => resolveConflict(conflict, false)}
                  >
                    <X className="mr-1.5 size-3" />
                    Keep mine
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Results summary */}
      {imported && !hasConflicts && (
        <Card className="border-green-200 bg-green-50/50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Check className="size-5 text-green-600" />
              Imported from{" "}
              {imported.source === "gbp"
                ? "Google Business Profile"
                : "your website"}
            </CardTitle>
            <p className="text-sm text-muted-foreground">
              This info has been saved to your account. You can edit it in
              Settings anytime.
            </p>
          </CardHeader>
          <CardContent className="space-y-3">
            {imported.company_name && (
              <div className="flex items-center gap-2 text-sm">
                <Building2 className="size-4 text-muted-foreground" />
                <span className="font-medium">{imported.company_name}</span>
              </div>
            )}
            {imported.phone && (
              <div className="flex items-center gap-2 text-sm">
                <Phone className="size-4 text-muted-foreground" />
                <span>{imported.phone}</span>
              </div>
            )}
            {imported.address && (
              <div className="flex items-center gap-2 text-sm">
                <MapPin className="size-4 text-muted-foreground" />
                <span>{imported.address}</span>
              </div>
            )}
            {imported.hours.length > 0 && (
              <div className="flex items-start gap-2 text-sm">
                <Clock className="mt-0.5 size-4 text-muted-foreground" />
                <div className="space-y-0.5">
                  {imported.hours.map((h) => (
                    <p key={h.day}>
                      {h.day}: {formatTime(h.open)} – {formatTime(h.close)}
                    </p>
                  ))}
                </div>
              </div>
            )}
            {imported.service_area.length > 0 && (
              <div className="flex items-start gap-2 text-sm">
                <MapPin className="mt-0.5 size-4 text-muted-foreground" />
                <div className="flex flex-wrap gap-1">
                  {imported.service_area.map((area) => (
                    <Badge key={area} variant="outline" className="text-xs">
                      {area}
                    </Badge>
                  ))}
                </div>
              </div>
            )}
            {imported.company_context && (
              <>
                <Separator />
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {imported.company_context}
                </p>
              </>
            )}
            {imported.services_count != null && imported.services_count > 0 && (
              <>
                <Separator />
                <p className="text-sm text-muted-foreground">
                  {imported.services_count} service
                  {imported.services_count === 1 ? "" : "s"} detected — you can
                  review and edit these in the next step.
                </p>
              </>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
