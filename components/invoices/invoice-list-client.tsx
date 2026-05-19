"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  FileText,
  Send,
  CreditCard,
  DollarSign,
  Clock,
  CheckCircle2,
  XCircle,
  Plus,
  Layers,
  Receipt,
} from "lucide-react";

interface CustomerRef {
  first_name: string;
  last_name: string;
  email: string | null;
  phone: string | null;
}

interface Invoice {
  id: string;
  invoice_number: string;
  status: string;
  total: number;
  amount_paid: number;
  payment_method: string | null;
  due_date: string | null;
  sent_at: string | null;
  paid_at: string | null;
  created_at: string;
  customer: CustomerRef | CustomerRef[];
}

const statusConfig: Record<string, { label: string; variant: "default" | "secondary" | "outline" | "destructive"; color: string }> = {
  draft: { label: "Draft", variant: "outline", color: "bg-gray-100 text-gray-700" },
  sent: { label: "Sent", variant: "secondary", color: "bg-blue-100 text-blue-700" },
  paid: { label: "Paid", variant: "default", color: "bg-green-100 text-green-700" },
  overdue: { label: "Overdue", variant: "destructive", color: "bg-red-100 text-red-700" },
  void: { label: "Void", variant: "outline", color: "bg-gray-100 text-gray-400 line-through" },
};

const tabs = ["all", "draft", "sent", "paid", "overdue", "void"] as const;

export function InvoiceListClient({ invoices }: { invoices: Invoice[] }) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<string>("all");
  const [batching, setBatching] = useState(false);

  const filtered = activeTab === "all"
    ? invoices
    : invoices.filter((inv) => inv.status === activeTab);

  const totals = {
    outstanding: invoices
      .filter((i) => i.status === "sent" || i.status === "overdue")
      .reduce((s, i) => s + i.total - i.amount_paid, 0),
    paid: invoices
      .filter((i) => i.status === "paid")
      .reduce((s, i) => s + i.amount_paid, 0),
    draft: invoices.filter((i) => i.status === "draft").length,
    overdue: invoices.filter((i) => i.status === "overdue").length,
  };

  async function handleBatch() {
    setBatching(true);
    try {
      const res = await fetch("/api/invoices/batch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (data.created > 0) {
        router.refresh();
      } else {
        alert(data.message || "No visits to invoice");
      }
    } finally {
      setBatching(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Invoices</h1>
          <p className="text-sm text-muted-foreground">
            Create, send, and track payments
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleBatch}
            disabled={batching}
            className="gap-1.5"
          >
            <Layers className="size-4" />
            {batching ? "Creating..." : "Batch Invoice"}
          </Button>
          <Link href="/invoices/new">
            <Button size="sm" className="gap-1.5">
              <Plus className="size-4" />
              New Invoice
            </Button>
          </Link>
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="relative overflow-hidden transition-shadow hover:shadow-md">
          <div className="absolute inset-y-0 left-0 w-1 bg-blue-500" />
          <CardHeader className="flex flex-row items-center justify-between pb-1">
            <CardTitle className="text-sm font-medium text-muted-foreground">Outstanding</CardTitle>
            <Clock className="size-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <span className="text-2xl font-bold">${totals.outstanding.toFixed(2)}</span>
          </CardContent>
        </Card>

        <Card className="relative overflow-hidden transition-shadow hover:shadow-md">
          <div className="absolute inset-y-0 left-0 w-1 bg-green-500" />
          <CardHeader className="flex flex-row items-center justify-between pb-1">
            <CardTitle className="text-sm font-medium text-muted-foreground">Collected</CardTitle>
            <DollarSign className="size-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <span className="text-2xl font-bold">${totals.paid.toFixed(2)}</span>
          </CardContent>
        </Card>

        <Card className="relative overflow-hidden transition-shadow hover:shadow-md">
          <div className="absolute inset-y-0 left-0 w-1 bg-gray-400" />
          <CardHeader className="flex flex-row items-center justify-between pb-1">
            <CardTitle className="text-sm font-medium text-muted-foreground">Drafts</CardTitle>
            <FileText className="size-4 text-gray-400" />
          </CardHeader>
          <CardContent>
            <span className="text-2xl font-bold">{totals.draft}</span>
          </CardContent>
        </Card>

        <Card className="relative overflow-hidden transition-shadow hover:shadow-md">
          <div className="absolute inset-y-0 left-0 w-1 bg-red-500" />
          <CardHeader className="flex flex-row items-center justify-between pb-1">
            <CardTitle className="text-sm font-medium text-muted-foreground">Overdue</CardTitle>
            <XCircle className="size-4 text-red-500" />
          </CardHeader>
          <CardContent>
            <span className="text-2xl font-bold">{totals.overdue}</span>
          </CardContent>
        </Card>
      </div>

      {/* Tab filters */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList variant="line">
          {tabs.map((tab) => (
            <TabsTrigger key={tab} value={tab}>
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
              {tab !== "all" && (
                <span className="ml-1.5 text-xs text-muted-foreground">
                  {invoices.filter((i) => i.status === tab).length}
                </span>
              )}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {/* Invoice table */}
      {filtered.length === 0 ? (
        activeTab === "all" && invoices.length === 0 ? (
          <Card className="border-dashed">
            <CardContent className="py-10">
              <div className="mx-auto max-w-sm text-center">
                <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-full bg-primary/10">
                  <Receipt className="size-6 text-primary" />
                </div>
                <h3 className="text-base font-semibold">No invoices yet</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Create your first invoice or batch-generate from completed service visits.
                </p>
                <div className="mt-6 grid gap-3 sm:grid-cols-2">
                  <Link
                    href="/invoices/new"
                    className="flex items-center gap-2.5 rounded-lg border bg-card p-3 text-left text-sm transition-colors hover:bg-muted/50"
                  >
                    <div className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary/10">
                      <Plus className="size-4 text-primary" />
                    </div>
                    <div>
                      <p className="font-medium">New invoice</p>
                      <p className="text-xs text-muted-foreground">Create manually</p>
                    </div>
                  </Link>
                  <button
                    onClick={handleBatch}
                    disabled={batching}
                    className="flex items-center gap-2.5 rounded-lg border bg-card p-3 text-left text-sm transition-colors hover:bg-muted/50 disabled:opacity-50"
                  >
                    <div className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary/10">
                      <Layers className="size-4 text-primary" />
                    </div>
                    <div>
                      <p className="font-medium">{batching ? "Creating..." : "Batch invoice"}</p>
                      <p className="text-xs text-muted-foreground">From completed visits</p>
                    </div>
                  </button>
                </div>
              </div>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardContent className="py-8 text-center">
              <FileText className="mx-auto mb-2 size-8 text-muted-foreground/40" />
              <p className="text-sm text-muted-foreground">
                No {activeTab === "all" ? "" : `${activeTab} `}invoices.
              </p>
            </CardContent>
          </Card>
        )
      ) : (
        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    <th className="px-4 py-3">Invoice</th>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Amount</th>
                    <th className="px-4 py-3">Due Date</th>
                    <th className="px-4 py-3">Created</th>
                    <th className="px-4 py-3"></th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {filtered.map((inv) => {
                    const cust = Array.isArray(inv.customer) ? inv.customer[0] : inv.customer;
                    const cfg = statusConfig[inv.status] ?? statusConfig.draft;
                    return (
                      <tr
                        key={inv.id}
                        className="cursor-pointer transition-colors hover:bg-muted/50"
                        onClick={() => router.push(`/invoices/${inv.id}`)}
                      >
                        <td className="px-4 py-3">
                          <span className="text-sm font-medium">{inv.invoice_number}</span>
                        </td>
                        <td className="px-4 py-3">
                          <span className="text-sm">
                            {cust ? `${cust.first_name} ${cust.last_name}` : "—"}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant={cfg.variant} className={`text-[10px] ${cfg.color}`}>
                            {cfg.label}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <span className="text-sm font-medium">${inv.total.toFixed(2)}</span>
                        </td>
                        <td className="px-4 py-3">
                          <span className="text-sm text-muted-foreground">
                            {inv.due_date
                              ? new Date(inv.due_date + "T00:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" })
                              : "—"}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span className="text-sm text-muted-foreground">
                            {new Date(inv.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1">
                            {inv.status === "paid" && (
                              <span className="flex items-center gap-1 text-xs text-green-600">
                                <CheckCircle2 className="size-3.5" />
                                {inv.payment_method && (
                                  <span className="capitalize">{inv.payment_method}</span>
                                )}
                              </span>
                            )}
                            {inv.status === "draft" && (
                              <Send className="size-3.5 text-muted-foreground" />
                            )}
                            {(inv.status === "sent" || inv.status === "overdue") && (
                              <DollarSign className="size-3.5 text-muted-foreground" />
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
