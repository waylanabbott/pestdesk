"use client";

import { useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { ArrowLeft, Plus, Trash2, MapPin, Mail, Phone } from "lucide-react";

interface ServicePlan {
  id: string;
  service_id: string;
  price: number;
  interval: string;
  service_name: string;
}

interface Customer {
  id: string;
  first_name: string;
  last_name: string;
  email: string | null;
  phone: string | null;
  address_line1: string | null;
  address_city: string | null;
  address_state: string | null;
  address_zip: string | null;
  plans: ServicePlan[];
}

interface Service {
  id: string;
  name: string;
  base_price: number | null;
}

interface LineItem {
  description: string;
  quantity: number;
  unit_price: number;
  service_id: string;
}

const STATE_TAX_RATES: Record<string, number> = {
  AL: 0.04, AK: 0, AZ: 0.056, AR: 0.065, CA: 0.0725,
  CO: 0.029, CT: 0.0635, DE: 0, FL: 0.06, GA: 0.04,
  HI: 0.04, ID: 0.06, IL: 0.0625, IN: 0.07, IA: 0.06,
  KS: 0.065, KY: 0.06, LA: 0.0445, ME: 0.055, MD: 0.06,
  MA: 0.0625, MI: 0.06, MN: 0.06875, MS: 0.07, MO: 0.04225,
  MT: 0, NE: 0.055, NV: 0.0685, NH: 0, NJ: 0.06625,
  NM: 0.05125, NY: 0.04, NC: 0.0475, ND: 0.05, OH: 0.0575,
  OK: 0.045, OR: 0, PA: 0.06, RI: 0.07, SC: 0.06,
  SD: 0.042, TN: 0.07, TX: 0.0625, UT: 0.0485, VT: 0.06,
  VA: 0.043, WA: 0.065, WV: 0.06, WI: 0.05, WY: 0.04,
  DC: 0.06,
};

const STATE_ABBRS = Object.keys(STATE_TAX_RATES);

function parseStateFromText(text: string): string | null {
  const words = text.replace(/[,]/g, " ").split(/\s+/);
  for (const w of words) {
    const upper = w.toUpperCase();
    if (STATE_ABBRS.includes(upper)) return upper;
  }
  return null;
}

function getCustomerState(c: {
  address_state: string | null;
  address_line1: string | null;
  address_city: string | null;
  address_zip: string | null;
}): string | null {
  if (c.address_state && c.address_state.trim().length >= 2) return c.address_state.trim().toUpperCase();
  const fullAddr = [c.address_line1, c.address_city, c.address_zip].filter(Boolean).join(" ");
  if (fullAddr) return parseStateFromText(fullAddr);
  return null;
}

function getTaxRateForState(state: string | null | undefined): number {
  if (!state) return 0;
  const abbr = state.trim().toUpperCase();
  return STATE_TAX_RATES[abbr] ?? 0;
}

function getStateName(abbr: string): string {
  const names: Record<string, string> = {
    AL: "Alabama", AK: "Alaska", AZ: "Arizona", AR: "Arkansas", CA: "California",
    CO: "Colorado", CT: "Connecticut", DE: "Delaware", FL: "Florida", GA: "Georgia",
    HI: "Hawaii", ID: "Idaho", IL: "Illinois", IN: "Indiana", IA: "Iowa",
    KS: "Kansas", KY: "Kentucky", LA: "Louisiana", ME: "Maine", MD: "Maryland",
    MA: "Massachusetts", MI: "Michigan", MN: "Minnesota", MS: "Mississippi", MO: "Missouri",
    MT: "Montana", NE: "Nebraska", NV: "Nevada", NH: "New Hampshire", NJ: "New Jersey",
    NM: "New Mexico", NY: "New York", NC: "North Carolina", ND: "North Dakota", OH: "Ohio",
    OK: "Oklahoma", OR: "Oregon", PA: "Pennsylvania", RI: "Rhode Island", SC: "South Carolina",
    SD: "South Dakota", TN: "Tennessee", TX: "Texas", UT: "Utah", VT: "Vermont",
    VA: "Virginia", WA: "Washington", WV: "West Virginia", WI: "Wisconsin", WY: "Wyoming",
    DC: "Washington DC",
  };
  return names[abbr] ?? abbr;
}

function formatInterval(interval: string): string {
  const labels: Record<string, string> = {
    monthly: "Monthly",
    quarterly: "Quarterly",
    semi_annual: "Semi-Annual",
    annual: "Annual",
  };
  return labels[interval] ?? interval;
}

export function NewInvoiceForm({
  customers,
  services,
  preselectedCustomerId,
  defaultTaxRate,
  companyState,
}: {
  customers: Customer[];
  services: Service[];
  preselectedCustomerId?: string;
  defaultTaxRate: number;
  companyState: string | null;
}) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [customerId, setCustomerId] = useState(preselectedCustomerId || "");
  const [dueDate, setDueDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    return d.toISOString().split("T")[0];
  });
  const [taxRate, setTaxRate] = useState(() => {
    if (preselectedCustomerId) {
      const cust = customers.find((c) => c.id === preselectedCustomerId);
      if (cust) {
        const state = getCustomerState(cust);
        if (state) {
          const rate = getTaxRateForState(state);
          if (rate > 0) return String(rate);
        }
      }
    }
    if (defaultTaxRate > 0) return String(defaultTaxRate);
    const rate = getTaxRateForState(companyState);
    return rate > 0 ? String(rate) : "0";
  });
  const [taxSource, setTaxSource] = useState<string | null>(() => {
    if (preselectedCustomerId) {
      const cust = customers.find((c) => c.id === preselectedCustomerId);
      if (cust) return getCustomerState(cust);
    }
    return companyState;
  });
  const [notes, setNotes] = useState("");
  const [lineItems, setLineItems] = useState<LineItem[]>(() => {
    if (preselectedCustomerId) {
      const cust = customers.find((c) => c.id === preselectedCustomerId);
      if (cust?.plans.length) {
        return cust.plans.map((p) => ({
          description: `${p.service_name} (${formatInterval(p.interval)})`,
          quantity: 1,
          unit_price: p.price,
          service_id: p.service_id,
        }));
      }
    }
    return [{ description: "", quantity: 1, unit_price: 0, service_id: "" }];
  });

  const selectedCustomer = customers.find((c) => c.id === customerId) ?? null;

  const handleCustomerChange = useCallback(
    (id: string) => {
      setCustomerId(id);
      const cust = customers.find((c) => c.id === id);
      if (!cust) return;

      const state = getCustomerState(cust);
      if (state) {
        const rate = getTaxRateForState(state);
        setTaxRate(String(rate));
        setTaxSource(state);
      }

      if (cust.plans.length > 0) {
        setLineItems(
          cust.plans.map((p) => ({
            description: `${p.service_name} (${formatInterval(p.interval)})`,
            quantity: 1,
            unit_price: p.price,
            service_id: p.service_id,
          }))
        );
      }
    },
    [customers]
  );

  function addLine() {
    setLineItems([...lineItems, { description: "", quantity: 1, unit_price: 0, service_id: "" }]);
  }

  function removeLine(index: number) {
    if (lineItems.length <= 1) return;
    setLineItems(lineItems.filter((_, i) => i !== index));
  }

  function updateLine(index: number, field: keyof LineItem, value: string | number) {
    const updated = [...lineItems];
    updated[index] = { ...updated[index], [field]: value };
    setLineItems(updated);
  }

  function handleServiceSelect(index: number, serviceId: string) {
    const svc = services.find((s) => s.id === serviceId);
    if (!svc) return;
    const updated = [...lineItems];
    updated[index] = {
      ...updated[index],
      service_id: serviceId,
      description: svc.name,
      unit_price: svc.base_price ?? 0,
    };
    setLineItems(updated);
  }

  const subtotal = lineItems.reduce((s, li) => s + li.quantity * li.unit_price, 0);
  const taxDecimal = parseFloat(taxRate) || 0;
  const tax = subtotal * taxDecimal;
  const total = subtotal + tax;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!customerId) return;
    if (lineItems.some((li) => !li.description || li.unit_price <= 0)) return;

    setSaving(true);
    try {
      const res = await fetch("/api/invoices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customer_id: customerId,
          line_items: lineItems,
          due_date: dueDate,
          tax_rate: taxDecimal,
          notes: notes || null,
        }),
      });

      if (res.ok) {
        const invoice = await res.json();
        router.push(`/invoices/${invoice.id}`);
      } else {
        const body = await res.json().catch(() => ({}));
        alert(body.error || "Failed to create invoice");
      }
    } finally {
      setSaving(false);
    }
  }

  const selectClass =
    "flex h-9 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50";

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-6 flex items-center gap-3">
        <Link href="/invoices" className="text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-5" />
        </Link>
        <h1 className="text-xl font-semibold">New Invoice</h1>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Customer & Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label>Customer *</Label>
                <select
                  value={customerId}
                  onChange={(e) => handleCustomerChange(e.target.value)}
                  className={selectClass}
                >
                  <option value="">Select customer...</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.first_name} {c.last_name}
                      {c.phone ? ` — ${c.phone}` : ""}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <Label>Due Date</Label>
                <Input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                />
              </div>
            </div>

            {selectedCustomer && (
              <div className="rounded-lg border bg-muted/30 p-3 space-y-1.5">
                <p className="text-sm font-medium">
                  {selectedCustomer.first_name} {selectedCustomer.last_name}
                </p>
                {selectedCustomer.address_line1 && (
                  <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <MapPin className="size-3" />
                    {selectedCustomer.address_line1}
                    {selectedCustomer.address_city && `, ${selectedCustomer.address_city}`}
                    {selectedCustomer.address_state && ` ${selectedCustomer.address_state}`}
                    {selectedCustomer.address_zip && ` ${selectedCustomer.address_zip}`}
                  </p>
                )}
                <div className="flex flex-wrap gap-x-4 gap-y-1">
                  {selectedCustomer.email && (
                    <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Mail className="size-3" />
                      {selectedCustomer.email}
                    </p>
                  )}
                  {selectedCustomer.phone && (
                    <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Phone className="size-3" />
                      {selectedCustomer.phone}
                    </p>
                  )}
                </div>
                {selectedCustomer.plans.length > 0 && (
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {selectedCustomer.plans.map((p) => (
                      <span
                        key={p.id}
                        className="inline-flex items-center gap-1 rounded-md bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary"
                      >
                        {p.service_name} · ${p.price.toFixed(2)}/{p.interval}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label>
                  Tax Rate
                  {taxDecimal > 0 && (
                    <span className="ml-1 font-normal text-muted-foreground">
                      ({(taxDecimal * 100).toFixed(2)}%)
                    </span>
                  )}
                </Label>
                <Input
                  type="number"
                  step="0.0001"
                  min="0"
                  max="1"
                  value={taxRate}
                  onChange={(e) => setTaxRate(e.target.value)}
                  placeholder="0.08375"
                />
                <p className="mt-1 text-xs text-muted-foreground">
                  {taxSource
                    ? `${getStateName(taxSource)} state rate (${(getTaxRateForState(taxSource) * 100).toFixed(2)}%)`
                    : "Select a customer to auto-fill based on service state"}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-sm">Line Items</CardTitle>
            <Button type="button" variant="outline" size="sm" onClick={addLine} className="gap-1.5">
              <Plus className="size-3.5" />
              Add Line
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            {lineItems.map((li, i) => (
              <div key={i} className="grid gap-3 rounded-lg border p-3 sm:grid-cols-12">
                <div className="sm:col-span-3">
                  <Label className="text-xs">Service</Label>
                  <select
                    value={li.service_id}
                    onChange={(e) => {
                      if (e.target.value) handleServiceSelect(i, e.target.value);
                    }}
                    className={`${selectClass} h-9`}
                  >
                    <option value="">Pick service...</option>
                    {services.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}{s.base_price ? ` ($${s.base_price})` : ""}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-4">
                  <Label className="text-xs">Description *</Label>
                  <Input
                    className="h-9"
                    required
                    value={li.description}
                    onChange={(e) => updateLine(i, "description", e.target.value)}
                    placeholder="Service description"
                  />
                </div>
                <div className="sm:col-span-2">
                  <Label className="text-xs">Qty</Label>
                  <Input
                    className="h-9"
                    type="number"
                    min="1"
                    value={li.quantity}
                    onChange={(e) => updateLine(i, "quantity", parseInt(e.target.value) || 1)}
                  />
                </div>
                <div className="sm:col-span-2">
                  <Label className="text-xs">Price ($)</Label>
                  <Input
                    className="h-9"
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={li.unit_price || ""}
                    onChange={(e) => updateLine(i, "unit_price", parseFloat(e.target.value) || 0)}
                  />
                </div>
                <div className="flex items-end sm:col-span-1">
                  {lineItems.length > 1 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-9 w-9 p-0 text-muted-foreground hover:text-destructive"
                      onClick={() => removeLine(i)}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  )}
                </div>
              </div>
            ))}

            {/* Totals */}
            <div className="ml-auto w-64 space-y-1 border-t pt-3">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Subtotal</span>
                <span>${subtotal.toFixed(2)}</span>
              </div>
              {tax > 0 && (
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">
                    Tax ({(taxDecimal * 100).toFixed(2)}%)
                  </span>
                  <span>${tax.toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between border-t pt-1 font-semibold">
                <span>Total</span>
                <span>${total.toFixed(2)}</span>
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
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Notes visible to customer on the invoice..."
              rows={3}
            />
          </CardContent>
        </Card>

        <div className="flex justify-end gap-3">
          <Button type="button" variant="outline" onClick={() => router.push("/invoices")}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving || !customerId}>
            {saving ? "Creating..." : "Create Invoice"}
          </Button>
        </div>
      </form>
    </div>
  );
}
