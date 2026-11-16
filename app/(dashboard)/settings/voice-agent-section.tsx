"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Phone,
  PhoneCall,
  Copy,
  Check,
  Loader2,
  Search,
  MapPin,
} from "lucide-react";

interface AvailableNumber {
  phone_number: string;
  friendly_name: string;
  locality: string;
  region: string;
}

interface VoiceAgentConfigProps {
  companyId: string;
  companyName: string;
  initialPhone: string;
  initialTwilioNumber: string;
  isAdmin?: boolean;
}

export function VoiceAgentConfig({
  companyId,
  companyName,
  initialPhone,
  initialTwilioNumber,
  isAdmin,
}: VoiceAgentConfigProps) {
  const router = useRouter();
  const [businessPhone, setBusinessPhone] = useState(initialPhone);
  const [twilioNumber, setTwilioNumber] = useState(initialTwilioNumber);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Number picker state
  const [areaCode, setAreaCode] = useState("");
  const [searching, setSearching] = useState(false);
  const [availableNumbers, setAvailableNumbers] = useState<AvailableNumber[]>([]);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [purchasing, setPurchasing] = useState<string | null>(null);
  const [purchaseError, setPurchaseError] = useState<string | null>(null);

  const isConnected = !!twilioNumber;

  async function handleSave() {
    setSaving(true);
    setError(null);
    setSaved(false);

    try {
      const res = await fetch("/api/voice/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          company_id: companyId,
          business_phone: businessPhone,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        setError(data.error || "Failed to save");
        return;
      }

      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch {
      setError("Failed to save settings");
    } finally {
      setSaving(false);
    }
  }

  async function handleSearch() {
    if (!/^\d{3}$/.test(areaCode)) {
      setSearchError("Enter a 3-digit area code");
      return;
    }

    setSearching(true);
    setSearchError(null);
    setAvailableNumbers([]);
    setPurchaseError(null);

    try {
      const res = await fetch("/api/voice/numbers/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ area_code: areaCode }),
      });

      const data = await res.json();

      if (!res.ok) {
        setSearchError(data.error || "Search failed");
        return;
      }

      if (data.numbers.length === 0) {
        setSearchError("No numbers available in that area code. Try a different one.");
        return;
      }

      setAvailableNumbers(data.numbers);
    } catch {
      setSearchError("Failed to search. Please try again.");
    } finally {
      setSearching(false);
    }
  }

  async function handlePurchase(phoneNumber: string) {
    setPurchasing(phoneNumber);
    setPurchaseError(null);

    try {
      const res = await fetch("/api/voice/numbers/purchase", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          company_id: companyId,
          phone_number: phoneNumber,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setPurchaseError(data.error || "Purchase failed");
        return;
      }

      setTwilioNumber(data.phone_number);
      setAvailableNumbers([]);
      router.refresh();
    } catch {
      setPurchaseError("Failed to purchase number. Please try again.");
    } finally {
      setPurchasing(null);
    }
  }

  function formatPhone(num: string): string {
    const digits = num.replace(/\D/g, "");
    if (digits.length === 11 && digits.startsWith("1")) {
      return `(${digits.slice(1, 4)}) ${digits.slice(4, 7)}-${digits.slice(7)}`;
    }
    if (digits.length === 10) {
      return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
    }
    return num;
  }

  function copySnippet() {
    const snippet = `<a href="tel:${twilioNumber}" class="pestdesk-phone">${formatPhone(twilioNumber)}</a>`;
    navigator.clipboard.writeText(snippet);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="space-y-6">
      {/* Status */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <PhoneCall className="size-5" />
              Voice Agent Status
            </CardTitle>
            <Badge variant={isConnected ? "default" : "secondary"}>
              {isConnected ? "Active" : "Not Connected"}
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          {isConnected ? (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">
                Your AI voice agent is active and answering calls.
              </p>
              <div className="rounded-lg border bg-muted/50 p-4">
                <p className="text-xs font-medium text-muted-foreground">
                  Your AI Phone Number
                </p>
                <p className="text-2xl font-bold tracking-tight">
                  {formatPhone(twilioNumber)}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Callers to this number get your AI receptionist. Press 1
                  transfers to your business line.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Get a dedicated phone number for your AI receptionist. Pick an
                area code local to your business and we&apos;ll set up
                everything automatically.
              </p>

              {/* Area code search */}
              <div className="space-y-3">
                <Label htmlFor="area-code">Area Code</Label>
                <div className="flex gap-2">
                  <Input
                    id="area-code"
                    type="text"
                    inputMode="numeric"
                    maxLength={3}
                    placeholder="702"
                    value={areaCode}
                    onChange={(e) =>
                      setAreaCode(e.target.value.replace(/\D/g, "").slice(0, 3))
                    }
                    className="w-24"
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleSearch();
                    }}
                  />
                  <Button
                    onClick={handleSearch}
                    disabled={searching || areaCode.length !== 3}
                  >
                    {searching ? (
                      <Loader2 className="mr-2 size-4 animate-spin" />
                    ) : (
                      <Search className="mr-2 size-4" />
                    )}
                    Search Numbers
                  </Button>
                </div>
                {searchError && (
                  <p className="text-sm text-destructive">{searchError}</p>
                )}
              </div>

              {/* Available numbers */}
              {availableNumbers.length > 0 && (
                <div className="space-y-2">
                  <p className="text-sm font-medium">Available Numbers</p>
                  <div className="space-y-2">
                    {availableNumbers.map((num) => (
                      <div
                        key={num.phone_number}
                        className="flex items-center justify-between rounded-lg border p-3"
                      >
                        <div>
                          <p className="font-mono font-medium">
                            {formatPhone(num.phone_number)}
                          </p>
                          {(num.locality || num.region) && (
                            <p className="flex items-center gap-1 text-xs text-muted-foreground">
                              <MapPin className="size-3" />
                              {[num.locality, num.region]
                                .filter(Boolean)
                                .join(", ")}
                            </p>
                          )}
                        </div>
                        <Button
                          size="sm"
                          className="pointer-coarse:h-11 pointer-coarse:px-3"
                          onClick={() => handlePurchase(num.phone_number)}
                          disabled={purchasing !== null}
                        >
                          {purchasing === num.phone_number ? (
                            <>
                              <Loader2 className="mr-2 size-3 animate-spin" />
                              Setting up...
                            </>
                          ) : (
                            "Select"
                          )}
                        </Button>
                      </div>
                    ))}
                  </div>
                  {purchaseError && (
                    <p className="text-sm text-destructive">{purchaseError}</p>
                  )}
                  <p className="text-xs text-muted-foreground">
                    Included with your PestDesk plan.
                  </p>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Configuration */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Phone className="size-5" />
            Configuration
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="business-phone">Business Phone Number</Label>
            <Input
              id="business-phone"
              type="tel"
              placeholder="(702) 755-0081"
              value={businessPhone}
              onChange={(e) => setBusinessPhone(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              When a caller presses 1 or the AI hands off, calls transfer to
              this number.
            </p>
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}

          <Button onClick={handleSave} disabled={saving}>
            {saving ? (
              <>
                <Loader2 className="mr-2 size-4 animate-spin" />
                Saving...
              </>
            ) : saved ? (
              <>
                <Check className="mr-2 size-4" />
                Saved
              </>
            ) : (
              "Save Settings"
            )}
          </Button>
        </CardContent>
      </Card>

      {/* How It Works */}
      <Card>
        <CardHeader>
          <CardTitle>How It Works</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm text-muted-foreground">
          <div className="flex gap-3">
            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
              1
            </span>
            <p>A customer calls your AI phone number.</p>
          </div>
          <div className="flex gap-3">
            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
              2
            </span>
            <p>
              Your AI receptionist ({companyName}&apos;s custom agent) answers,
              qualifies the lead, and can provide quotes.
            </p>
          </div>
          <div className="flex gap-3">
            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
              3
            </span>
            <p>The AI can book appointments directly on your calendar.</p>
          </div>
          <div className="flex gap-3">
            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
              4
            </span>
            <p>
              At any time, the caller can press 1 or ask to speak to a person —
              the call transfers to your business line.
            </p>
          </div>
          <div className="flex gap-3">
            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
              5
            </span>
            <p>
              Every call creates a lead in your dashboard with the full
              conversation transcript.
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Embed on Website — admin only */}
      {isConnected && isAdmin && (
        <Card>
          <CardHeader>
            <CardTitle>Display on Your Website</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Add this number to your website so visitors can call your AI
              receptionist directly.
            </p>
            <div className="relative">
              <pre className="overflow-x-auto rounded-lg border bg-muted p-4 text-xs">
                {`<a href="tel:${twilioNumber}" class="pestdesk-phone">${formatPhone(twilioNumber)}</a>`}
              </pre>
              <Button
                variant="ghost"
                size="sm"
                className="pointer-coarse:h-11 pointer-coarse:px-3 absolute right-2 top-2"
                onClick={copySnippet}
              >
                {copied ? (
                  <Check className="size-4" />
                ) : (
                  <Copy className="size-4" />
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
