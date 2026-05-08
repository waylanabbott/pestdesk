"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ArrowLeft, Plus, Trash2 } from "lucide-react";

interface Customer {
  id: string;
  first_name: string;
  last_name: string;
  email: string | null;
  phone: string | null;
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

export function NewInvoiceForm({
  customers,
  services,
  preselectedCustomerId,
}: {
  customers: Customer[];
  services: Service[];
  preselectedCustomerId?: string;
}) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [customerId, setCustomerId] = useState(preselectedCustomerId || "");
  const [dueDate, setDueDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    return d.toISOString().split("T")[0];
  });
  const [taxRate, setTaxRate] = useState("0");
  const [notes, setNotes] = useState("");
  const [lineItems, setLineItems] = useState<LineItem[]>([
    { description: "", quantity: 1, unit_price: 0, service_id: "" },
  ]);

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
  const tax = subtotal * (parseFloat(taxRate) || 0);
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
          tax_rate: parseFloat(taxRate) || 0,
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
                <Select value={customerId || undefined} onValueChange={(v) => v && setCustomerId(v as string)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select customer..." />
                  </SelectTrigger>
                  <SelectContent>
                    {customers.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.first_name} {c.last_name}
                        {c.phone ? ` — ${c.phone}` : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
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
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label>Tax Rate (%)</Label>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  max="1"
                  value={taxRate}
                  onChange={(e) => setTaxRate(e.target.value)}
                  placeholder="0.0825 for 8.25%"
                />
                <p className="mt-1 text-xs text-muted-foreground">
                  Enter as decimal (e.g. 0.0825 = 8.25%)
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
                  <Select
                    value={li.service_id || undefined}
                    onValueChange={(v) => v && handleServiceSelect(i, v as string)}
                  >
                    <SelectTrigger className="h-9">
                      <SelectValue placeholder="Optional..." />
                    </SelectTrigger>
                    <SelectContent>
                      {services.map((s) => (
                        <SelectItem key={s.id} value={s.id}>
                          {s.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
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
                  <span className="text-muted-foreground">Tax</span>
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
