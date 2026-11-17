"use client";

import { useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Plus, Trash2, MapPin, Mail, Phone, ChevronDown, ChevronRight, X } from "lucide-react";
import {
  Select as ShadSelect,
  SelectContent as ShadSelectContent,
  SelectItem as ShadSelectItem,
  SelectTrigger as ShadSelectTrigger,
  SelectValue as ShadSelectValue,
} from "@/components/ui/select";
import { COMMON_CHEMICALS, type Chemical as ChemicalType } from "@/lib/types";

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

type Chemical = ChemicalType;

interface Service {
  id: string;
  name: string;
  base_price: number | null;
  chemicals_json?: Chemical[] | null;
}

interface AdditionalInfo {
  technician: string;
  chemicals: Chemical[];
  issues_targeted: string;
  locations_treated: string;
}

interface LineItem {
  description: string;
  quantity: number;
  unit_price: number;
  service_id: string;
}

const STATE_TAX_RATES: Record<string, number> = {
  AL: 4, AK: 0, AZ: 5.6, AR: 6.5, CA: 7.25,
  CO: 2.9, CT: 6.35, DE: 0, FL: 6, GA: 4,
  HI: 4, ID: 6, IL: 6.25, IN: 7, IA: 6,
  KS: 6.5, KY: 6, LA: 4.45, ME: 5.5, MD: 6,
  MA: 6.25, MI: 6, MN: 6.875, MS: 7, MO: 4.225,
  MT: 0, NE: 5.5, NV: 6.85, NH: 0, NJ: 6.625,
  NM: 5.125, NY: 4, NC: 4.75, ND: 5, OH: 5.75,
  OK: 4.5, OR: 0, PA: 6, RI: 7, SC: 6,
  SD: 4.2, TN: 7, TX: 6.25, UT: 4.85, VT: 6,
  VA: 4.3, WA: 6.5, WV: 6, WI: 5, WY: 4,
  DC: 6,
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

function resolveInitialTaxRate(
  customers: Customer[],
  preselectedCustomerId: string | undefined,
  defaultTaxRate: number,
  companyState: string | null
): { rate: number; source: string | null } {
  if (preselectedCustomerId) {
    const cust = customers.find((c) => c.id === preselectedCustomerId);
    if (cust) {
      const state = getCustomerState(cust);
      if (state) {
        const rate = getTaxRateForState(state);
        if (rate > 0) return { rate, source: state };
      }
    }
  }
  if (defaultTaxRate > 0) return { rate: defaultTaxRate * 100, source: companyState };
  if (companyState) {
    const rate = getTaxRateForState(companyState);
    if (rate > 0) return { rate, source: companyState };
  }
  return { rate: 0, source: null };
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
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [customerId, setCustomerId] = useState(preselectedCustomerId || "");
  const [dueDate, setDueDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    return d.toISOString().split("T")[0];
  });

  const initial = resolveInitialTaxRate(customers, preselectedCustomerId, defaultTaxRate, companyState);
  const [taxPercent, setTaxPercent] = useState(String(initial.rate));
  const [taxSource, setTaxSource] = useState<string | null>(initial.source);

  const [notes, setNotes] = useState("");
  const [showAdditional, setShowAdditional] = useState(false);
  const [additionalInfo, setAdditionalInfo] = useState<AdditionalInfo>({
    technician: "",
    chemicals: [],
    issues_targeted: "",
    locations_treated: "",
  });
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
    if (services.length > 0) {
      const svc = services[0];
      return [{ description: svc.name, quantity: 1, unit_price: svc.base_price ?? 0, service_id: svc.id }];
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
        setTaxPercent(String(getTaxRateForState(state)));
        setTaxSource(state);
      }

      const serviceIds: string[] = [];
      if (cust.plans.length > 0) {
        setLineItems(
          cust.plans.map((p) => {
            serviceIds.push(p.service_id);
            return {
              description: `${p.service_name} (${formatInterval(p.interval)})`,
              quantity: 1,
              unit_price: p.price,
              service_id: p.service_id,
            };
          })
        );
      } else if (services.length > 0) {
        const svc = services[0];
        serviceIds.push(svc.id);
        setLineItems([{ description: svc.name, quantity: 1, unit_price: svc.base_price ?? 0, service_id: svc.id }]);
      }

      const chems: Chemical[] = [];
      const seen = new Set<string>();
      for (const sid of serviceIds) {
        const svc = services.find((s) => s.id === sid);
        for (const c of svc?.chemicals_json ?? []) {
          if (!seen.has(c.name)) { seen.add(c.name); chems.push(c); }
        }
      }
      if (chems.length > 0) {
        setAdditionalInfo((prev) => ({ ...prev, chemicals: chems }));
      }
    },
    [customers, services]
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

    const chems = svc.chemicals_json ?? [];
    if (chems.length > 0) {
      setAdditionalInfo((prev) => {
        const existing = new Set(prev.chemicals.map((c) => c.name));
        const merged = [...prev.chemicals, ...chems.filter((c) => !existing.has(c.name))];
        return { ...prev, chemicals: merged };
      });
    }
  }

  const hasAdditionalInfo =
    additionalInfo.technician.trim() ||
    additionalInfo.chemicals.length > 0 ||
    additionalInfo.issues_targeted.trim() ||
    additionalInfo.locations_treated.trim();

  const subtotal = lineItems.reduce((s, li) => s + li.quantity * li.unit_price, 0);
  const taxPct = parseFloat(taxPercent) || 0;
  const taxDecimal = taxPct / 100;
  const tax = subtotal * taxDecimal;
  const total = subtotal + tax;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!customerId) return;
    if (lineItems.some((li) => !li.description || li.unit_price <= 0)) return;

    setSaving(true);
    setSubmitError(null);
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
          additional_info: hasAdditionalInfo ? additionalInfo : null,
        }),
      });

      if (res.ok) {
        const invoice = await res.json();
        router.push(`/invoices/${invoice.id}`);
      } else {
        const body = await res.json().catch(() => ({}));
        setSubmitError(body.error || "Failed to create invoice");
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-6">
        <nav className="mb-2 flex items-center gap-1.5 text-sm text-muted-foreground">
          <Link href="/invoices" className="hover:text-foreground transition-colors">Invoices</Link>
          <ChevronRight className="size-3.5" />
          <span className="font-medium text-foreground">New Invoice</span>
        </nav>
        <h1 className="text-2xl font-semibold tracking-tight">New Invoice</h1>
        <p className="text-sm text-muted-foreground">Create and send an invoice to a customer</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Customer & Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label>Customer *</Label>
                <ShadSelect value={customerId || undefined} onValueChange={(v) => v && handleCustomerChange(v)}>
                  <ShadSelectTrigger className="w-full">
                    <ShadSelectValue placeholder="Select customer...">
                      {selectedCustomer && `${selectedCustomer.first_name} ${selectedCustomer.last_name}`}
                    </ShadSelectValue>
                  </ShadSelectTrigger>
                  <ShadSelectContent>
                    {customers.map((c) => (
                      <ShadSelectItem key={c.id} value={c.id}>
                        {c.first_name} {c.last_name}
                        {c.phone ? ` — ${c.phone}` : ""}
                      </ShadSelectItem>
                    ))}
                  </ShadSelectContent>
                </ShadSelect>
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
                  <ShadSelect value={li.service_id || undefined} onValueChange={(v) => v && handleServiceSelect(i, v)}>
                    <ShadSelectTrigger className="h-9 w-full">
                      <ShadSelectValue placeholder="Pick service...">
                        {services.find((s) => s.id === li.service_id)?.name}
                      </ShadSelectValue>
                    </ShadSelectTrigger>
                    <ShadSelectContent>
                      {services.map((s) => (
                        <ShadSelectItem key={s.id} value={s.id}>
                          {s.name}{s.base_price ? ` ($${s.base_price})` : ""}
                        </ShadSelectItem>
                      ))}
                    </ShadSelectContent>
                  </ShadSelect>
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
            <div className="ml-auto w-72 space-y-1.5 border-t pt-3">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Subtotal</span>
                <span>${subtotal.toFixed(2)}</span>
              </div>
              <div className="flex items-center justify-between gap-2 text-sm">
                <div className="flex items-center gap-1.5">
                  <span className="text-muted-foreground">Tax</span>
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    max="100"
                    value={taxPercent}
                    onChange={(e) => setTaxPercent(e.target.value)}
                    className="h-6 w-16 px-1.5 text-xs text-center"
                  />
                  <span className="text-muted-foreground">%</span>
                </div>
                <span>${tax.toFixed(2)}</span>
              </div>
              {taxSource && (
                <p className="text-[10px] text-muted-foreground">
                  {getStateName(taxSource)} state rate
                </p>
              )}
              <div className="flex justify-between border-t pt-1.5 font-semibold">
                <span>Total</span>
                <span>${total.toFixed(2)}</span>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="cursor-pointer" onClick={() => setShowAdditional((v) => !v)}>
            <CardTitle className="flex items-center gap-2 text-sm">
              {showAdditional ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
              Additional Information
              <span className="text-xs font-normal text-muted-foreground">(optional)</span>
            </CardTitle>
          </CardHeader>
          {showAdditional && (
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label className="text-xs">Technician</Label>
                  <Input
                    value={additionalInfo.technician}
                    onChange={(e) => setAdditionalInfo((prev) => ({ ...prev, technician: e.target.value }))}
                    placeholder="Who performed the service"
                  />
                </div>
                <div>
                  <Label className="text-xs">Issues Targeted</Label>
                  <Input
                    value={additionalInfo.issues_targeted}
                    onChange={(e) => setAdditionalInfo((prev) => ({ ...prev, issues_targeted: e.target.value }))}
                    placeholder="e.g. Preventative, Scorpions"
                  />
                </div>
              </div>

              <div>
                <Label className="text-xs">Locations Treated</Label>
                <Input
                  value={additionalInfo.locations_treated}
                  onChange={(e) => setAdditionalInfo((prev) => ({ ...prev, locations_treated: e.target.value }))}
                  placeholder="e.g. Barrier, Perimeter, Interior"
                />
              </div>

              <div className="space-y-2">
                <Label className="text-xs">Products &amp; Chemicals</Label>
                {additionalInfo.chemicals.length === 0 && (
                  <p className="text-xs text-muted-foreground">
                    No products added. These auto-populate from service settings.
                  </p>
                )}
                {additionalInfo.chemicals.map((chem, ci) => {
                  const isPreset = COMMON_CHEMICALS.some((cc) => cc.name === chem.name);
                  return (
                    <div key={ci} className="flex items-start gap-2 rounded-lg border p-2">
                      <div className="flex-1 space-y-1.5">
                        {isPreset ? (
                          <span className="text-xs font-medium">{chem.name}</span>
                        ) : (
                          <Input
                            className="h-7 text-xs font-medium"
                            placeholder="Product name"
                            value={chem.name}
                            onChange={(e) => {
                              const updated = [...additionalInfo.chemicals];
                              updated[ci] = { ...updated[ci], name: e.target.value };
                              setAdditionalInfo((prev) => ({ ...prev, chemicals: updated }));
                            }}
                          />
                        )}
                        <div className="grid grid-cols-2 gap-2">
                          <Input
                            className="h-7 text-xs"
                            placeholder="Active ingredient"
                            value={chem.active_ingredient}
                            onChange={(e) => {
                              const updated = [...additionalInfo.chemicals];
                              updated[ci] = { ...updated[ci], active_ingredient: e.target.value };
                              setAdditionalInfo((prev) => ({ ...prev, chemicals: updated }));
                            }}
                          />
                          <Input
                            className="h-7 text-xs"
                            placeholder="EPA #"
                            value={chem.epa_number}
                            onChange={(e) => {
                              const updated = [...additionalInfo.chemicals];
                              updated[ci] = { ...updated[ci], epa_number: e.target.value };
                              setAdditionalInfo((prev) => ({ ...prev, chemicals: updated }));
                            }}
                          />
                        </div>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-7 shrink-0"
                        onClick={() => {
                          const updated = additionalInfo.chemicals.filter((_, i) => i !== ci);
                          setAdditionalInfo((prev) => ({ ...prev, chemicals: updated }));
                        }}
                      >
                        <X className="size-3" />
                      </Button>
                    </div>
                  );
                })}
                <div className="flex gap-2">
                  <ShadSelect
                    value=""
                    onValueChange={(v) => {
                      const preset = COMMON_CHEMICALS.find((c) => c.name === v);
                      if (!preset) return;
                      if (additionalInfo.chemicals.some((c) => c.name === preset.name)) return;
                      setAdditionalInfo((prev) => ({ ...prev, chemicals: [...prev.chemicals, { ...preset }] }));
                    }}
                  >
                    <ShadSelectTrigger className="h-8 flex-1 text-xs">
                      <ShadSelectValue placeholder="Select a product..." />
                    </ShadSelectTrigger>
                    <ShadSelectContent>
                      {COMMON_CHEMICALS
                        .filter((cc) => !additionalInfo.chemicals.some((c) => c.name === cc.name))
                        .map((cc) => (
                          <ShadSelectItem key={cc.name} value={cc.name}>{cc.name}</ShadSelectItem>
                        ))}
                    </ShadSelectContent>
                  </ShadSelect>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="shrink-0 text-xs"
                    onClick={() => {
                      setAdditionalInfo((prev) => ({
                        ...prev,
                        chemicals: [...prev.chemicals, { name: "", active_ingredient: "", epa_number: "" }],
                      }));
                    }}
                  >
                    Other
                  </Button>
                </div>
              </div>
            </CardContent>
          )}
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

        {submitError && (
          <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {submitError}
          </p>
        )}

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
