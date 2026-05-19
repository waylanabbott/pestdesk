"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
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
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { formatPhone, normalizePhone } from "@/lib/utils";

interface AvailableLead {
  id: string;
  homeowner_name: string | null;
  homeowner_phone: string | null;
  homeowner_email: string | null;
  address: string | null;
}

export function NewCustomerForm({
  companyId,
  availableLeads,
  companyDefaults,
}: {
  companyId: string;
  availableLeads: AvailableLead[];
  companyDefaults?: { city: string; state: string };
}) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    first_name: "",
    last_name: "",
    email: "",
    phone: "",
    address_line1: "",
    address_city: companyDefaults?.city ?? "",
    address_state: companyDefaults?.state ?? "",
    address_zip: "",
    notes: "",
    lead_id: "",
  });

  function handleLeadSelect(leadId: string) {
    const lead = availableLeads.find((l) => l.id === leadId);
    if (!lead) return;

    const parts = (lead.homeowner_name ?? "").split(" ");
    setForm({
      ...form,
      lead_id: leadId,
      first_name: parts[0] || "",
      last_name: parts.slice(1).join(" ") || "",
      email: lead.homeowner_email ?? "",
      phone: lead.homeowner_phone ?? "",
      address_line1: lead.address ?? "",
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);

    const res = await fetch("/api/customers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        source: form.lead_id ? "lead" : "manual",
        lead_id: form.lead_id || null,
      }),
    });

    if (res.ok) {
      const customer = await res.json();
      router.push(`/customers/${customer.id}`);
    } else {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-6">
        <nav className="mb-2 flex items-center gap-1.5 text-sm text-muted-foreground">
          <Link href="/customers" className="hover:text-foreground transition-colors">Customers</Link>
          <ChevronRight className="size-3.5" />
          <span className="font-medium text-foreground">New Customer</span>
        </nav>
        <h1 className="text-2xl font-semibold tracking-tight">Add Customer</h1>
        <p className="text-sm text-muted-foreground">Fill in the details to create a new customer record</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {availableLeads.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Convert from Lead</CardTitle>
            </CardHeader>
            <CardContent>
              <Select value={form.lead_id || undefined} onValueChange={(v) => v && handleLeadSelect(v as string)}>
                <SelectTrigger>
                  <SelectValue placeholder="Select a booked lead to convert..." />
                </SelectTrigger>
                <SelectContent>
                  {availableLeads.map((l) => (
                    <SelectItem key={l.id} value={l.id}>
                      {l.homeowner_name || "Unknown"} —{" "}
                      {l.homeowner_phone || "no phone"}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Customer Info</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label>First Name *</Label>
                <Input
                  required
                  value={form.first_name}
                  onChange={(e) =>
                    setForm({ ...form, first_name: e.target.value })
                  }
                />
              </div>
              <div>
                <Label>Last Name *</Label>
                <Input
                  required
                  value={form.last_name}
                  onChange={(e) =>
                    setForm({ ...form, last_name: e.target.value })
                  }
                />
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label>Email</Label>
                <Input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </div>
              <div>
                <Label>Phone</Label>
                <Input
                  type="tel"
                  placeholder="(702) 555-1234"
                  value={formatPhone(form.phone) || form.phone}
                  onChange={(e) => setForm({ ...form, phone: normalizePhone(e.target.value) })}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Address</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label>Street Address *</Label>
              <Input
                required
                value={form.address_line1}
                onChange={(e) =>
                  setForm({ ...form, address_line1: e.target.value })
                }
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <Label>City *</Label>
                <Input
                  required
                  value={form.address_city}
                  onChange={(e) =>
                    setForm({ ...form, address_city: e.target.value })
                  }
                />
              </div>
              <div>
                <Label>State *</Label>
                <Input
                  required
                  value={form.address_state}
                  onChange={(e) =>
                    setForm({ ...form, address_state: e.target.value })
                  }
                />
              </div>
              <div>
                <Label>ZIP *</Label>
                <Input
                  required
                  value={form.address_zip}
                  onChange={(e) =>
                    setForm({ ...form, address_zip: e.target.value })
                  }
                />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Notes</CardTitle>
          </CardHeader>
          <CardContent>
            <Textarea
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Any notes about this customer..."
              rows={3}
            />
          </CardContent>
        </Card>

        <div className="flex justify-end gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => router.push("/customers")}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? "Saving..." : "Create Customer"}
          </Button>
        </div>
      </form>
    </div>
  );
}
