"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  Loader2,
  CreditCard,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Zap,
  Send,
} from "lucide-react";
import { toast } from "sonner";

// ---------- AutoPay Tab ----------

interface AutoPayCustomer {
  id: string;
  first_name: string;
  last_name: string;
  email: string | null;
  phone: string | null;
  has_card: boolean;
  card_expired: boolean;
  card_last4: string | null;
  card_brand: string | null;
  card_exp_month: number | null;
  card_exp_year: number | null;
  has_autopay: boolean;
  balance: number;
  charge_status: "will_charge" | "fix_payment" | "no_balance";
}

interface AutoPaySummary {
  willCharge: number;
  fixPayment: number;
  totalReady: number;
  totalNeedsFix: number;
}

export function AutoPayTab() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [customers, setCustomers] = useState<AutoPayCustomer[]>([]);
  const [summary, setSummary] = useState<AutoPaySummary>({
    willCharge: 0,
    fixPayment: 0,
    totalReady: 0,
    totalNeedsFix: 0,
  });
  const [charging, setCharging] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [chargeResults, setChargeResults] = useState<{
    charged: number;
    failed: number;
    skipped: number;
    total_collected: number;
    results: Array<{
      invoice_number: string;
      customer_name: string;
      amount: number;
      status: string;
      error?: string;
    }>;
  } | null>(null);

  useEffect(() => {
    fetch("/api/billing/autopay")
      .then((r) => r.json())
      .then((data) => {
        setCustomers(data.customers ?? []);
        setSummary(data.summary ?? { willCharge: 0, fixPayment: 0, totalReady: 0, totalNeedsFix: 0 });
      })
      .finally(() => setLoading(false));
  }, []);

  async function handleChargeAll() {
    setConfirmOpen(false);
    setCharging(true);
    setChargeResults(null);
    try {
      const res = await fetch("/api/invoices/charge-all", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirm: true }),
      });
      const data = await res.json();

      if (!res.ok) {
        toast.error(data.error ?? "Charge failed");
        return;
      }

      setChargeResults(data);
      if (data.charged > 0) {
        toast.success(
          `Charged ${data.charged} invoice${data.charged === 1 ? "" : "s"} — $${data.total_collected.toFixed(2)} collected`
        );
      }
      if (data.failed > 0) {
        toast.error(`${data.failed} charge${data.failed === 1 ? "" : "s"} failed`);
      }

      // Refresh data
      const refreshRes = await fetch("/api/billing/autopay");
      const refreshData = await refreshRes.json();
      setCustomers(refreshData.customers ?? []);
      setSummary(refreshData.summary ?? summary);
    } catch {
      toast.error("Charge failed — network error");
    } finally {
      setCharging(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="size-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const willCharge = customers.filter((c) => c.charge_status === "will_charge");
  const needsFix = customers.filter((c) => c.charge_status === "fix_payment");

  // Cards expiring within 2 months
  const now = new Date();
  const cm = now.getMonth() + 1;
  const cy = now.getFullYear();
  const expiringSoon = customers.filter((c) => {
    if (!c.has_card || c.card_expired || !c.card_exp_month || !c.card_exp_year) return false;
    const monthsLeft = (c.card_exp_year - cy) * 12 + (c.card_exp_month - cm);
    return monthsLeft >= 0 && monthsLeft <= 2;
  });

  return (
    <div className="space-y-4">
      {/* Summary bar */}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex items-center gap-3 rounded-lg border border-green-200 bg-green-50 p-4">
          <div className="flex size-10 items-center justify-center rounded-full bg-green-100">
            <CheckCircle2 className="size-5 text-green-600" />
          </div>
          <div>
            <p className="text-2xl font-bold text-green-700">
              ${summary.totalReady.toFixed(2)}
            </p>
            <p className="text-sm text-green-600">
              {summary.willCharge} customer{summary.willCharge === 1 ? "" : "s"}{" "}
              ready to charge
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-lg border border-red-200 bg-red-50 p-4">
          <div className="flex size-10 items-center justify-center rounded-full bg-red-100">
            <AlertTriangle className="size-5 text-red-600" />
          </div>
          <div>
            <p className="text-2xl font-bold text-red-700">
              ${summary.totalNeedsFix.toFixed(2)}
            </p>
            <p className="text-sm text-red-600">
              {summary.fixPayment} customer{summary.fixPayment === 1 ? "" : "s"}{" "}
              need payment info
            </p>
          </div>
        </div>
      </div>

      {/* Charge All button */}
      {summary.willCharge > 0 && (
        <Button
          onClick={() => setConfirmOpen(true)}
          disabled={charging}
          className="w-full bg-green-600 hover:bg-green-700 gap-2"
          size="lg"
        >
          {charging ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Zap className="size-4" />
          )}
          {charging
            ? "Processing charges..."
            : `Charge All — $${summary.totalReady.toFixed(2)}`}
        </Button>
      )}

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Charge all cards on file?"
        description={
          <>
            This charges {summary.willCharge} customer{summary.willCharge === 1 ? "" : "s"} a
            total of ${summary.totalReady.toFixed(2)}. Charges cannot be undone from here.
          </>
        }
        confirmLabel={`Charge ${summary.willCharge} customer${summary.willCharge === 1 ? "" : "s"}`}
        onConfirm={() => {
          void handleChargeAll();
        }}
      />

      {/* Charge results */}
      {chargeResults && (
        <Card>
          <CardContent className="pt-4 space-y-2">
            <p className="text-sm font-medium">Charge Results</p>
            <div className="flex gap-4 text-sm">
              {chargeResults.charged > 0 && (
                <span className="flex items-center gap-1 text-green-600">
                  <CheckCircle2 className="size-3.5" />
                  {chargeResults.charged} charged ($
                  {chargeResults.total_collected.toFixed(2)})
                </span>
              )}
              {chargeResults.failed > 0 && (
                <span className="flex items-center gap-1 text-red-600">
                  <XCircle className="size-3.5" />
                  {chargeResults.failed} failed
                </span>
              )}
              {chargeResults.skipped > 0 && (
                <span className="text-muted-foreground">
                  {chargeResults.skipped} skipped
                </span>
              )}
            </div>
            {chargeResults.results.some((r) => r.status === "failed") && (
              <div className="mt-2 space-y-1">
                {chargeResults.results
                  .filter((r) => r.status === "failed")
                  .map((r) => (
                    <p
                      key={r.invoice_number}
                      className="text-xs text-red-600"
                    >
                      {r.customer_name} ({r.invoice_number}): {r.error}
                    </p>
                  ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Customer list */}
      {customers.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <CreditCard className="mx-auto mb-3 size-8 text-muted-foreground/50" />
            <p className="text-sm text-muted-foreground">
              No customers with outstanding balances.
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="overflow-x-auto p-0">
            <table className="w-full">
              <thead>
                <tr className="border-b text-left text-xs font-medium text-muted-foreground">
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Card</th>
                  <th className="px-4 py-3 text-right">Balance</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {willCharge.map((c) => (
                  <tr
                    key={c.id}
                    className="cursor-pointer hover:bg-muted/50"
                    onClick={() => router.push(`/customers?id=${c.id}`)}
                  >
                    <td className="px-4 py-3">
                      <span className="text-sm font-medium">
                        {c.first_name} {c.last_name}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-xs text-muted-foreground">
                        {c.card_brand} •••• {c.card_last4}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <span className="text-sm font-medium">
                        ${c.balance.toFixed(2)}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <Badge className="bg-green-100 text-green-800 text-xs">
                        Will Charge
                      </Badge>
                    </td>
                  </tr>
                ))}
                {needsFix.map((c) => (
                  <tr
                    key={c.id}
                    className="cursor-pointer hover:bg-muted/50"
                    onClick={() => router.push(`/customers?id=${c.id}`)}
                  >
                    <td className="px-4 py-3">
                      <span className="text-sm font-medium">
                        {c.first_name} {c.last_name}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-xs text-muted-foreground">
                        {c.card_expired
                          ? `Expired ${c.card_exp_month}/${c.card_exp_year}`
                          : "No card"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <span className="text-sm font-medium">
                        ${c.balance.toFixed(2)}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <Badge className="bg-red-100 text-red-800 text-xs">
                        Fix Payment Info
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {/* Cards expiring soon */}
      {expiringSoon.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <AlertTriangle className="size-4 text-amber-500" />
            <p className="text-sm font-medium">
              {expiringSoon.length} card{expiringSoon.length === 1 ? "" : "s"} expiring soon
            </p>
          </div>
          <Card>
            <CardContent className="overflow-x-auto p-0">
              <table className="w-full">
                <thead>
                  <tr className="border-b text-left text-xs font-medium text-muted-foreground">
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Card</th>
                    <th className="px-4 py-3">Expires</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {expiringSoon.map((c) => (
                    <tr
                      key={c.id}
                      className="cursor-pointer hover:bg-muted/50"
                      onClick={() => router.push(`/customers?id=${c.id}`)}
                    >
                      <td className="px-4 py-3">
                        <span className="text-sm font-medium">
                          {c.first_name} {c.last_name}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-xs text-muted-foreground">
                          {c.card_brand} •••• {c.card_last4}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <Badge className="bg-amber-100 text-amber-800 text-xs">
                          {String(c.card_exp_month).padStart(2, "0")}/{c.card_exp_year}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}

// ---------- AR Aging Tab ----------

interface AgingBuckets {
  current: { amount: number; count: number };
  over30: { amount: number; count: number };
  over60: { amount: number; count: number };
  over90: { amount: number; count: number };
}

interface AgingRow {
  id: string;
  invoice_number: string;
  customer_name: string;
  balance: number;
  due_date: string | null;
  days_overdue: number;
  bucket: string;
}

export function AgingTab() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [totalOwed, setTotalOwed] = useState(0);
  const [buckets, setBuckets] = useState<AgingBuckets>({
    current: { amount: 0, count: 0 },
    over30: { amount: 0, count: 0 },
    over60: { amount: 0, count: 0 },
    over90: { amount: 0, count: 0 },
  });
  const [rows, setRows] = useState<AgingRow[]>([]);

  useEffect(() => {
    fetch("/api/billing/aging")
      .then((r) => r.json())
      .then((data) => {
        setTotalOwed(data.totalOwed ?? 0);
        setBuckets(data.buckets ?? buckets);
        setRows(data.rows ?? []);
      })
      .finally(() => setLoading(false));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="size-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const agingBars = [
    {
      label: "Total Owed",
      amount: totalOwed,
      count: rows.length,
      color: "bg-green-500",
      textColor: "text-white",
    },
    {
      label: "Current",
      amount: buckets.current.amount,
      count: buckets.current.count,
      color: "bg-green-500",
      textColor: "text-white",
    },
    {
      label: "Over 30 Days",
      amount: buckets.over30.amount,
      count: buckets.over30.count,
      color: "bg-yellow-500",
      textColor: "text-white",
    },
    {
      label: "Over 60 Days",
      amount: buckets.over60.amount,
      count: buckets.over60.count,
      color: "bg-orange-500",
      textColor: "text-white",
    },
    {
      label: "Over 90 Days",
      amount: buckets.over90.amount,
      count: buckets.over90.count,
      color: "bg-red-500",
      textColor: "text-white",
    },
  ];

  return (
    <div className="space-y-4">
      {/* Aging color bars */}
      <div className="grid grid-cols-2 gap-0.5 overflow-hidden rounded-lg sm:grid-cols-5 [&>*:first-child]:col-span-2 sm:[&>*:first-child]:col-span-1">
        {agingBars.map((bar) => (
          <div
            key={bar.label}
            className={`${bar.color} ${bar.textColor} px-3 py-2.5 text-center`}
          >
            <p className="text-xs font-medium opacity-90">{bar.label}</p>
            <p className="text-lg font-bold">${bar.amount.toFixed(2)}</p>
            <p className="text-xs opacity-75">
              {bar.count} invoice{bar.count === 1 ? "" : "s"}
            </p>
          </div>
        ))}
      </div>

      {/* Invoice rows */}
      {rows.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <CheckCircle2 className="mx-auto mb-3 size-8 text-green-500/50" />
            <p className="text-sm text-muted-foreground">
              No outstanding receivables. All caught up!
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="overflow-x-auto p-0">
            <table className="w-full">
              <thead>
                <tr className="border-b text-left text-xs font-medium text-muted-foreground">
                  <th className="px-4 py-3">Invoice</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3 text-right">Balance</th>
                  <th className="px-4 py-3">Due Date</th>
                  <th className="px-4 py-3">Age</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {rows.map((row) => {
                  const bucketColors: Record<string, string> = {
                    current: "bg-green-100 text-green-800",
                    over30: "bg-yellow-100 text-yellow-800",
                    over60: "bg-orange-100 text-orange-800",
                    over90: "bg-red-100 text-red-800",
                  };
                  const bucketLabels: Record<string, string> = {
                    current: "Current",
                    over30: "30+ days",
                    over60: "60+ days",
                    over90: "90+ days",
                  };

                  return (
                    <tr
                      key={row.id}
                      className="cursor-pointer hover:bg-muted/50"
                      onClick={() => router.push(`/invoices/${row.id}`)}
                    >
                      <td className="px-4 py-3">
                        <span className="text-sm font-medium">
                          {row.invoice_number}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-sm">{row.customer_name}</span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span className="text-sm font-medium">
                          ${row.balance.toFixed(2)}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-sm text-muted-foreground">
                          {row.due_date
                            ? new Date(
                                row.due_date + "T00:00:00"
                              ).toLocaleDateString("en-US", {
                                month: "short",
                                day: "numeric",
                              })
                            : "—"}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          className={`text-xs ${bucketColors[row.bucket] ?? ""}`}
                        >
                          {bucketLabels[row.bucket] ?? row.bucket}
                        </Badge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

// ---------- Collections Tab ----------

interface CollectionCustomer {
  id: string;
  first_name: string;
  last_name: string;
  email: string | null;
  phone: string | null;
  balance: number;
  days_overdue: number;
}

export function CollectionsTab() {
  const [loading, setLoading] = useState(true);
  const [customers, setCustomers] = useState<CollectionCustomer[]>([]);
  const [sendingEmail, setSendingEmail] = useState<string | null>(null);
  const [sendingSms, setSendingSms] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/billing/aging")
      .then((r) => r.json())
      .then((data) => {
        // Group by customer and only show overdue (30+ days)
        const customerMap = new Map<
          string,
          CollectionCustomer & { invoiceCount: number }
        >();

        for (const row of data.rows ?? []) {
          if (row.days_overdue < 1) continue;
          // We don't have customer_id in aging rows, use customer_name as key
          const key = row.customer_name;
          if (!customerMap.has(key)) {
            customerMap.set(key, {
              id: row.id,
              first_name: row.customer_name.split(" ")[0] ?? "",
              last_name: row.customer_name.split(" ").slice(1).join(" ") ?? "",
              email: null,
              phone: null,
              balance: 0,
              days_overdue: 0,
              invoiceCount: 0,
            });
          }
          const entry = customerMap.get(key)!;
          entry.balance += row.balance;
          entry.days_overdue = Math.max(entry.days_overdue, row.days_overdue);
          entry.invoiceCount++;
        }

        setCustomers(
          Array.from(customerMap.values()).sort(
            (a, b) => b.days_overdue - a.days_overdue
          )
        );
      })
      .finally(() => setLoading(false));
  }, []);

  async function sendReminder(customerId: string, method: "email" | "sms") {
    if (method === "email") setSendingEmail(customerId);
    else setSendingSms(customerId);

    try {
      // For now, show a toast — SMS/email collection templates can be built out later
      toast.info(
        `${method === "email" ? "Email" : "SMS"} reminder queued. Collection templates coming soon.`
      );
    } finally {
      if (method === "email") setSendingEmail(null);
      else setSendingSms(null);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="size-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (customers.length === 0) {
    return (
      <Card>
        <CardContent className="py-12 text-center">
          <CheckCircle2 className="mx-auto mb-3 size-8 text-green-500/50" />
          <p className="text-sm text-muted-foreground">
            No overdue accounts. Nice work!
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent className="overflow-x-auto p-0">
        <table className="w-full">
          <thead>
            <tr className="border-b text-left text-xs font-medium text-muted-foreground">
              <th className="px-4 py-3">Customer</th>
              <th className="px-4 py-3 text-right">Total Due</th>
              <th className="px-4 py-3">Days Overdue</th>
              <th className="px-4 py-3 text-center">Send Reminder</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {customers.map((c) => (
              <tr key={c.id} className="hover:bg-muted/50">
                <td className="px-4 py-3">
                  <span className="text-sm font-medium">
                    {c.first_name} {c.last_name}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  <span className="text-sm font-medium">
                    ${c.balance.toFixed(2)}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <Badge
                    className={`text-xs ${
                      c.days_overdue > 90
                        ? "bg-red-100 text-red-800"
                        : c.days_overdue > 60
                          ? "bg-orange-100 text-orange-800"
                          : c.days_overdue > 30
                            ? "bg-yellow-100 text-yellow-800"
                            : "bg-gray-100 text-gray-800"
                    }`}
                  >
                    {c.days_overdue} days
                  </Badge>
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center justify-center gap-1.5">
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 gap-1 text-xs"
                      disabled={sendingEmail === c.id}
                      onClick={() => sendReminder(c.id, "email")}
                    >
                      <Send className="size-3" />
                      Email
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 gap-1 text-xs"
                      disabled={sendingSms === c.id}
                      onClick={() => sendReminder(c.id, "sms")}
                    >
                      <Send className="size-3" />
                      SMS
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
}
