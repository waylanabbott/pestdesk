"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { createClient } from "@/lib/supabase/client";

const US_TIMEZONES = [
  { value: "America/New_York", label: "Eastern (ET)" },
  { value: "America/Chicago", label: "Central (CT)" },
  { value: "America/Denver", label: "Mountain (MT)" },
  { value: "America/Los_Angeles", label: "Pacific (PT)" },
  { value: "America/Phoenix", label: "Arizona (no DST)" },
  { value: "America/Anchorage", label: "Alaska (AKT)" },
  { value: "Pacific/Honolulu", label: "Hawaii (HT)" },
];

interface BusinessProfileFormProps {
  companyId: string;
  initialValues: {
    phone: string;
    address_line1: string;
    address_city: string;
    address_state: string;
    address_zip: string;
    timezone: string;
    default_tax_rate: string;
  };
  nextHref?: string;
}

export function BusinessProfileForm({
  companyId,
  initialValues,
  nextHref,
}: BusinessProfileFormProps) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(initialValues);

  function update(field: string, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSave() {
    setSaving(true);
    const supabase = createClient();
    await supabase
      .from("companies")
      .update({
        phone: form.phone || null,
        address_line1: form.address_line1 || null,
        address_city: form.address_city || null,
        address_state: form.address_state || null,
        address_zip: form.address_zip || null,
        timezone: form.timezone,
        default_tax_rate: parseFloat(form.default_tax_rate) || 0,
      })
      .eq("id", companyId);

    if (nextHref) {
      router.push(nextHref);
    } else {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Contact Info</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label>Business Phone *</Label>
            <Input
              type="tel"
              placeholder="(555) 123-4567"
              value={form.phone}
              onChange={(e) => update("phone", e.target.value)}
            />
            <p className="mt-1 text-xs text-muted-foreground">
              Shown on invoices and used for customer callbacks
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Business Address</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label>Street Address</Label>
            <Input
              placeholder="123 Main St"
              value={form.address_line1}
              onChange={(e) => update("address_line1", e.target.value)}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <Label>City</Label>
              <Input
                placeholder="Las Vegas"
                value={form.address_city}
                onChange={(e) => update("address_city", e.target.value)}
              />
            </div>
            <div>
              <Label>State</Label>
              <Input
                placeholder="NV"
                maxLength={2}
                value={form.address_state}
                onChange={(e) =>
                  update("address_state", e.target.value.toUpperCase())
                }
              />
            </div>
            <div>
              <Label>ZIP</Label>
              <Input
                placeholder="89101"
                maxLength={10}
                value={form.address_zip}
                onChange={(e) => update("address_zip", e.target.value)}
              />
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            Used on invoices and as default city/state when adding new customers
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Operations</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label>Timezone</Label>
              <Select
                value={form.timezone}
                onValueChange={(v) => v && update("timezone", v)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {US_TIMEZONES.map((tz) => (
                    <SelectItem key={tz.value} value={tz.value}>
                      {tz.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="mt-1 text-xs text-muted-foreground">
                Used for scheduling, reminders, and invoice dates
              </p>
            </div>
            <div>
              <Label>Default Tax Rate</Label>
              <Input
                type="number"
                step="0.0001"
                min="0"
                max="1"
                placeholder="0.0825"
                value={form.default_tax_rate}
                onChange={(e) => update("default_tax_rate", e.target.value)}
              />
              <p className="mt-1 text-xs text-muted-foreground">
                Enter as decimal (0.0825 = 8.25%) — auto-applied to new invoices
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Button onClick={handleSave} disabled={saving} className="w-full sm:w-auto">
        {saving ? "Saving..." : nextHref ? "Save & Continue" : "Save"}
      </Button>
    </div>
  );
}
