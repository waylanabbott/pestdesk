"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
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
  has_card: boolean;
  card_expired: boolean;
  card_last4: string | null;
  card_brand: string | null;
  card_exp_month: number | null;
  card_exp_year: number | null;
  balance: number;
  charge_status: "will_charge" | "fix_payment";
}

interface AutoPaySummary {
  willCharge: number;
  invoiceCount: number;
  totalReady: number;
  fixPayment: number;
  totalNeedsFix: number;
}

const EMPTY_SUMMARY: AutoPaySummary = {
  willCharge: 0,
  invoiceCount: 0,
  totalReady: 0,
  fixPayment: 0,
  totalNeedsFix: 0,
};

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

export function AutoPayTab() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [customers, setCustomers] = useState<AutoPayCustomer[]>([]);
  const [summary, setSummary] = useState<AutoPaySummary>(EMPTY_SUMMARY);
  const [charging, setCharging] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [chargeResults, setChargeResults] = useState<{
    charged: number;
    failed: number;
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
        setSummary(data.summary ?? EMPTY_SUMMARY);
      })
      .finally(() => setLoading(false));
  }, []);

  async function reload() {
    const res = await fetch("/api/billing/autopay");
    const data = await res.json();
    setCustomers(data.customers ?? []);
    setSummary(data.summary ?? EMPTY_SUMMARY);
  }

  async function handleChargeAll() {
    setConfirmOpen(false);
    setCharging(true);
    setChargeResults(null);
    try {
      const res = await fetch("/api/invoices/charge-all", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // What the confirmation showed; the server refuses if it no longer matches.
        body: JSON.stringify({
          confirm: true,
          expected_count: summary.invoiceCount,
          expected_total: summary.totalReady,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        toast.error(data.error ?? "Charge failed");
        if (res.status === 409) await reload();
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

      await reload();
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
              {plural(summary.invoiceCount, "due invoice")} from{" "}
              {plural(summary.willCharge, "AutoPay customer")} ready to charge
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
              {summary.fixPayment === 1
                ? "1 customer needs payment info"
                : `${summary.fixPayment} customers need payment info`}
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
        title="Charge AutoPay customers?"
        description={
          <>
            This charges{" "}
            <span className="font-medium text-foreground">
              {plural(summary.invoiceCount, "due invoice")} for {plural(summary.willCharge, "customer")}
              , ${summary.totalReady.toFixed(2)} in total
            </span>
            . Only customers on AutoPay with a card on file are charged, and only for invoices
            due today or earlier. Charges cannot be undone from here.
          </>
        }
        confirmLabel={`Charge $${summary.totalReady.toFixed(2)}`}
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
              No AutoPay customers have an invoice due.
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="overflow-x-auto p-0">
            <table className="w-full">
              <thead>
                <tr className="border-b text-left text-xs font-medium text-muted-foreground">
                  <th className="px-2 py-3 sm:px-4">Customer</th>
                  <th className="hidden px-4 py-3 sm:table-cell">Card</th>
                  <th className="px-2 py-3 text-right sm:px-4">Balance</th>
                  <th className="px-2 py-3 sm:px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {willCharge.map((c) => (
                  <tr
                    key={c.id}
                    className="cursor-pointer hover:bg-muted/50"
                    onClick={() => router.push(`/customers/${c.id}`)}
                  >
                    <td className="px-2 py-3 sm:px-4">
                      <span className="text-sm font-medium">
                        {c.first_name} {c.last_name}
                      </span>
                      <span className="block text-xs text-muted-foreground sm:hidden">
                        {c.card_brand} •••• {c.card_last4}
                      </span>
                    </td>
                    <td className="hidden px-4 py-3 sm:table-cell">
                      <span className="text-xs text-muted-foreground">
                        {c.card_brand} •••• {c.card_last4}
                      </span>
                    </td>
                    <td className="px-2 py-3 text-right sm:px-4">
                      <span className="text-sm font-medium">
                        ${c.balance.toFixed(2)}
                      </span>
                    </td>
                    <td className="px-2 py-3 sm:px-4">
                      <Badge className="whitespace-nowrap bg-green-100 text-green-800 text-xs">
                        Will Charge
                      </Badge>
                    </td>
                  </tr>
                ))}
                {needsFix.map((c) => (
                  <tr
                    key={c.id}
                    className="cursor-pointer hover:bg-muted/50"
                    onClick={() => router.push(`/customers/${c.id}`)}
                  >
                    <td className="px-2 py-3 sm:px-4">
                      <span className="text-sm font-medium">
                        {c.first_name} {c.last_name}
                      </span>
                      <span className="block text-xs text-muted-foreground sm:hidden">
                        {c.card_expired
                          ? `Expired ${c.card_exp_month}/${c.card_exp_year}`
                          : "No card"}
                      </span>
                    </td>
                    <td className="hidden px-4 py-3 sm:table-cell">
                      <span className="text-xs text-muted-foreground">
                        {c.card_expired
                          ? `Expired ${c.card_exp_month}/${c.card_exp_year}`
                          : "No card"}
                      </span>
                    </td>
                    <td className="px-2 py-3 text-right sm:px-4">
                      <span className="text-sm font-medium">
                        ${c.balance.toFixed(2)}
                      </span>
                    </td>
                    <td className="px-2 py-3 sm:px-4">
                      <Badge className="whitespace-nowrap bg-red-100 text-red-800 text-xs">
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
                      onClick={() => router.push(`/customers/${c.id}`)}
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
  days1to30: { amount: number; count: number };
  days31to60: { amount: number; count: number };
  days61to90: { amount: number; count: number };
  over90: { amount: number; count: number };
}

interface AgingRow {
  id: string;
  invoice_number: string;
  customer_id: string;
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
    days1to30: { amount: 0, count: 0 },
    days31to60: { amount: 0, count: 0 },
    days61to90: { amount: 0, count: 0 },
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
      label: "1-30 Days Late",
      amount: buckets.days1to30.amount,
      count: buckets.days1to30.count,
      color: "bg-yellow-500",
      textColor: "text-white",
    },
    {
      label: "31-60 Days Late",
      amount: buckets.days31to60.amount,
      count: buckets.days31to60.count,
      color: "bg-amber-600",
      textColor: "text-white",
    },
    {
      label: "61-90 Days Late",
      amount: buckets.days61to90.amount,
      count: buckets.days61to90.count,
      color: "bg-orange-600",
      textColor: "text-white",
    },
    {
      label: "90+ Days Late",
      amount: buckets.over90.amount,
      count: buckets.over90.count,
      color: "bg-red-500",
      textColor: "text-white",
    },
  ];

  return (
    <div className="space-y-4">
      {/* Aging color bars */}
      <div className="grid grid-cols-2 gap-0.5 overflow-hidden rounded-lg sm:grid-cols-3 lg:grid-cols-6">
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
                  <th className="px-2 py-3 sm:px-4">Invoice</th>
                  <th className="px-2 py-3 sm:px-4">Customer</th>
                  <th className="px-2 py-3 text-right sm:px-4">Balance</th>
                  <th className="hidden px-4 py-3 sm:table-cell">Due Date</th>
                  <th className="px-2 py-3 sm:px-4">Age</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {rows.map((row) => {
                  const bucketColors: Record<string, string> = {
                    current: "bg-green-100 text-green-800",
                    days1to30: "bg-yellow-100 text-yellow-800",
                    days31to60: "bg-amber-100 text-amber-800",
                    days61to90: "bg-orange-100 text-orange-800",
                    over90: "bg-red-100 text-red-800",
                  };
                  const dueLabel = row.due_date
                    ? new Date(row.due_date + "T00:00:00").toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                      })
                    : "—";

                  return (
                    <tr
                      key={row.id}
                      className="cursor-pointer hover:bg-muted/50"
                      onClick={() => router.push(`/invoices/${row.id}`)}
                    >
                      <td className="px-2 py-3 sm:px-4">
                        <span className="whitespace-nowrap text-sm font-medium">
                          {row.invoice_number}
                        </span>
                        <span className="block whitespace-nowrap text-xs text-muted-foreground sm:hidden">
                          Due {dueLabel}
                        </span>
                      </td>
                      <td className="px-2 py-3 sm:px-4">
                        <span className="text-sm">{row.customer_name}</span>
                      </td>
                      <td className="px-2 py-3 text-right sm:px-4">
                        <span className="text-sm font-medium">
                          ${row.balance.toFixed(2)}
                        </span>
                      </td>
                      <td className="hidden px-4 py-3 sm:table-cell">
                        <span className="text-sm text-muted-foreground">{dueLabel}</span>
                      </td>
                      <td className="px-2 py-3 sm:px-4">
                        <Badge
                          className={`whitespace-nowrap text-xs ${bucketColors[row.bucket] ?? ""}`}
                        >
                          {row.days_overdue > 0
                            ? `${row.days_overdue} day${row.days_overdue === 1 ? "" : "s"} late`
                            : "Current"}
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
        // Group overdue invoices by customer
        const customerMap = new Map<
          string,
          CollectionCustomer & { invoiceCount: number }
        >();

        for (const row of data.rows ?? []) {
          if (row.days_overdue < 1) continue;
          const key = row.customer_id;
          if (!customerMap.has(key)) {
            customerMap.set(key, {
              id: row.customer_id,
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
      // Nothing is sent yet: collection templates have not been built.
      toast.info(
        `${method === "email" ? "Email" : "SMS"} reminders are not available yet. Nothing was sent.`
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
              <th className="px-2 py-3 sm:px-4">Customer</th>
              <th className="px-2 py-3 text-right sm:px-4">Total Due</th>
              <th className="hidden px-4 py-3 sm:table-cell">Days Overdue</th>
              <th className="px-2 py-3 text-center sm:px-4">Send Reminder</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {customers.map((c) => (
              <tr key={c.id} className="hover:bg-muted/50">
                <td className="px-2 py-3 sm:px-4">
                  <Link
                    href={`/customers/${c.id}`}
                    className="text-sm font-medium underline-offset-4 hover:underline"
                  >
                    {c.first_name} {c.last_name}
                  </Link>
                  <span className="block text-xs text-muted-foreground sm:hidden">
                    {c.days_overdue} day{c.days_overdue === 1 ? "" : "s"} overdue
                  </span>
                </td>
                <td className="px-2 py-3 text-right sm:px-4">
                  <span className="text-sm font-medium">
                    ${c.balance.toFixed(2)}
                  </span>
                </td>
                <td className="hidden px-4 py-3 sm:table-cell">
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
                <td className="px-2 py-3 sm:px-4">
                  <div className="flex items-center justify-center gap-1.5">
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 gap-1 text-xs pointer-coarse:h-11"
                      disabled={sendingEmail === c.id}
                      onClick={() => sendReminder(c.id, "email")}
                    >
                      <Send className="size-3" />
                      Email
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 gap-1 text-xs pointer-coarse:h-11"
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
