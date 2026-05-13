"use client";

import { useState } from "react";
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

interface CompanyProfileSectionProps {
  companyId: string;
  initialValues: {
    name: string;
    email: string;
    phone: string;
    address_line1: string;
    address_city: string;
    address_state: string;
    address_zip: string;
    timezone: string;
    default_tax_rate: string;
    plan: string;
  };
}

export function CompanyProfileSection({
  companyId,
  initialValues,
}: CompanyProfileSectionProps) {
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [form, setForm] = useState(initialValues);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pwSaving, setPwSaving] = useState(false);
  const [pwMessage, setPwMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  function update(field: string, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSave() {
    setSaving(true);
    const supabase = createClient();
    await supabase
      .from("companies")
      .update({
        name: form.name,
        email: form.email,
        phone: form.phone || null,
        address_line1: form.address_line1 || null,
        address_city: form.address_city || null,
        address_state: form.address_state || null,
        address_zip: form.address_zip || null,
        timezone: form.timezone,
        default_tax_rate: parseFloat(form.default_tax_rate) || 0,
      })
      .eq("id", companyId);
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Company Profile</CardTitle>
        <p className="text-sm text-muted-foreground">
          Core business info — shown on invoices, used to pre-fill forms, and
          powers scheduling.
        </p>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label>Company Name</Label>
            <Input
              value={form.name}
              onChange={(e) => update("name", e.target.value)}
            />
          </div>
          <div>
            <Label>Email</Label>
            <Input
              type="email"
              value={form.email}
              onChange={(e) => update("email", e.target.value)}
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label>Phone</Label>
            <Input
              type="tel"
              placeholder="(555) 123-4567"
              value={form.phone}
              onChange={(e) => update("phone", e.target.value)}
            />
          </div>
          <div>
            <Label>Plan</Label>
            <Input
              value={form.plan}
              disabled
              className="bg-muted capitalize"
            />
          </div>
        </div>

        <div className="border-t pt-4">
          <p className="mb-3 text-sm font-medium">Business Address</p>
          <div className="space-y-3">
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
          </div>
        </div>

        <div className="border-t pt-4">
          <p className="mb-3 text-sm font-medium">Defaults</p>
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
                Decimal (0.0825 = 8.25%) — auto-applied to new invoices
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Button onClick={handleSave} disabled={saving}>
            {saving ? "Saving..." : "Save Changes"}
          </Button>
          {saved && (
            <span className="text-sm text-green-600">Saved</span>
          )}
        </div>

        <div className="border-t pt-4">
          <p className="mb-3 text-sm font-medium">Change Password</p>
          <div className="space-y-3">
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <Label>Current Password</Label>
                <Input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                />
              </div>
              <div>
                <Label>New Password</Label>
                <Input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  minLength={10}
                />
                <p className="mt-1 text-xs text-muted-foreground">10+ chars, uppercase, lowercase, and a number</p>
              </div>
              <div>
                <Label>Confirm Password</Label>
                <Input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Button
                variant="outline"
                disabled={pwSaving || !currentPassword || !newPassword}
                onClick={async () => {
                  setPwMessage(null);
                  if (newPassword.length < 10 || !/[a-z]/.test(newPassword) || !/[A-Z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
                    setPwMessage({ type: "error", text: "Password needs 10+ chars with uppercase, lowercase, and a number" });
                    return;
                  }
                  if (newPassword !== confirmPassword) {
                    setPwMessage({ type: "error", text: "Passwords don't match" });
                    return;
                  }
                  setPwSaving(true);
                  const supabase = createClient();
                  const { error: signInError } = await supabase.auth.signInWithPassword({
                    email: form.email,
                    password: currentPassword,
                  });
                  if (signInError) {
                    setPwMessage({ type: "error", text: "Current password is incorrect" });
                    setPwSaving(false);
                    return;
                  }
                  const { error } = await supabase.auth.updateUser({ password: newPassword });
                  setPwSaving(false);
                  if (error) {
                    setPwMessage({ type: "error", text: error.message });
                  } else {
                    setPwMessage({ type: "success", text: "Password updated" });
                    setCurrentPassword("");
                    setNewPassword("");
                    setConfirmPassword("");
                    setTimeout(() => setPwMessage(null), 3000);
                  }
                }}
              >
                {pwSaving ? "Updating..." : "Update Password"}
              </Button>
              {pwMessage && (
                <span className={`text-sm ${pwMessage.type === "success" ? "text-green-600" : "text-red-600"}`}>
                  {pwMessage.text}
                </span>
              )}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
