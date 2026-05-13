"use client";

import { useState } from "react";
import { CreditCard, FileText, CheckCircle2, Clock, AlertCircle, ExternalLink } from "lucide-react";

interface PortalInvoice {
  id: string;
  invoiceNumber: string;
  status: string;
  total: number;
  amountPaid: number;
  dueDate: string | null;
  createdAt: string;
  paidAt: string | null;
  paymentToken: string | null;
}

const statusStyles: Record<string, { label: string; icon: typeof CheckCircle2; color: string; bg: string }> = {
  paid: { label: "Paid", icon: CheckCircle2, color: "text-green-700", bg: "bg-green-50" },
  sent: { label: "Due", icon: Clock, color: "text-blue-700", bg: "bg-blue-50" },
  overdue: { label: "Overdue", icon: AlertCircle, color: "text-red-700", bg: "bg-red-50" },
  draft: { label: "Pending", icon: Clock, color: "text-gray-500", bg: "bg-gray-50" },
  void: { label: "Void", icon: AlertCircle, color: "text-gray-400", bg: "bg-gray-50" },
};

export function PortalClient({
  token,
  customer,
  invoices,
  totalOwed,
  companyName,
  connectedAccountId,
  stripeEnabled,
}: {
  token: string;
  customer: {
    id: string;
    name: string;
    email: string | null;
    cardOnFile: boolean;
    cardBrand: string | null;
    cardLast4: string | null;
    cardExpMonth: number | null;
    cardExpYear: number | null;
  };
  invoices: PortalInvoice[];
  totalOwed: number;
  companyName: string;
  connectedAccountId: string | null;
  stripeEnabled: boolean;
}) {
  const [tab, setTab] = useState<"invoices" | "card">("invoices");

  const unpaidInvoices = invoices.filter((i) => i.status !== "paid" && i.status !== "void");
  const paidInvoices = invoices.filter((i) => i.status === "paid");

  return (
    <div className="space-y-4">
      {/* Welcome + Balance */}
      <div className="rounded-lg border bg-white p-6 shadow-sm">
        <p className="text-sm text-gray-500">Welcome back,</p>
        <p className="text-xl font-semibold text-gray-900">{customer.name}</p>
        {totalOwed > 0 ? (
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-gray-900">${totalOwed.toFixed(2)}</span>
            <span className="text-sm text-gray-500">balance due</span>
          </div>
        ) : (
          <div className="mt-3 flex items-center gap-2 text-green-600">
            <CheckCircle2 className="size-5" />
            <span className="font-medium">All caught up — no balance due</span>
          </div>
        )}
      </div>

      {/* Tab nav */}
      <div className="flex gap-1 rounded-lg border bg-white p-1 shadow-sm">
        <button
          className={`flex flex-1 items-center justify-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition ${
            tab === "invoices" ? "bg-gray-900 text-white" : "text-gray-600 hover:bg-gray-50"
          }`}
          onClick={() => setTab("invoices")}
        >
          <FileText className="size-4" />
          Invoices
        </button>
        {stripeEnabled && (
          <button
            className={`flex flex-1 items-center justify-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition ${
              tab === "card" ? "bg-gray-900 text-white" : "text-gray-600 hover:bg-gray-50"
            }`}
            onClick={() => setTab("card")}
          >
            <CreditCard className="size-4" />
            Payment Method
          </button>
        )}
      </div>

      {tab === "invoices" && (
        <div className="space-y-3">
          {unpaidInvoices.length > 0 && (
            <div className="rounded-lg border bg-white shadow-sm">
              <div className="border-b px-4 py-3">
                <h3 className="text-sm font-semibold text-gray-900">Outstanding</h3>
              </div>
              <div className="divide-y">
                {unpaidInvoices.map((inv) => (
                  <InvoiceRow key={inv.id} invoice={inv} />
                ))}
              </div>
            </div>
          )}

          {paidInvoices.length > 0 && (
            <div className="rounded-lg border bg-white shadow-sm">
              <div className="border-b px-4 py-3">
                <h3 className="text-sm font-semibold text-gray-500">History</h3>
              </div>
              <div className="divide-y">
                {paidInvoices.map((inv) => (
                  <InvoiceRow key={inv.id} invoice={inv} />
                ))}
              </div>
            </div>
          )}

          {invoices.length === 0 && (
            <div className="rounded-lg border bg-white px-4 py-8 text-center shadow-sm">
              <p className="text-sm text-gray-500">No invoices yet</p>
            </div>
          )}
        </div>
      )}

      {tab === "card" && stripeEnabled && (
        <div className="rounded-lg border bg-white p-6 shadow-sm">
          <h3 className="mb-4 text-sm font-semibold text-gray-900">Card on File</h3>
          {customer.cardOnFile && customer.cardLast4 ? (
            <div className="flex items-center gap-4">
              <div className="flex size-12 items-center justify-center rounded-lg bg-gray-100">
                <CreditCard className="size-6 text-gray-600" />
              </div>
              <div>
                <p className="text-sm font-medium text-gray-900">
                  {customer.cardBrand ? customer.cardBrand.charAt(0).toUpperCase() + customer.cardBrand.slice(1) : "Card"} ending in {customer.cardLast4}
                </p>
                {customer.cardExpMonth && customer.cardExpYear && (
                  <p className="text-xs text-gray-500">
                    Expires {String(customer.cardExpMonth).padStart(2, "0")}/{customer.cardExpYear}
                  </p>
                )}
              </div>
            </div>
          ) : (
            <p className="text-sm text-gray-500">
              No card on file. Contact {companyName} to add a payment method.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function InvoiceRow({ invoice }: { invoice: PortalInvoice }) {
  const cfg = statusStyles[invoice.status] ?? statusStyles.draft;
  const Icon = cfg.icon;
  const amountDue = invoice.total - invoice.amountPaid;
  const isPaid = invoice.status === "paid";
  const appUrl = typeof window !== "undefined" ? window.location.origin : "";

  return (
    <div className="flex items-center justify-between px-4 py-3">
      <div className="flex items-center gap-3">
        <div className={`flex size-8 items-center justify-center rounded-full ${cfg.bg}`}>
          <Icon className={`size-4 ${cfg.color}`} />
        </div>
        <div>
          <p className="text-sm font-medium text-gray-900">{invoice.invoiceNumber}</p>
          <p className="text-xs text-gray-500">
            {new Date(invoice.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
            {invoice.dueDate && !isPaid && (
              <> · Due {new Date(invoice.dueDate + "T00:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" })}</>
            )}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-3">
        <div className="text-right">
          <p className={`text-sm font-semibold ${isPaid ? "text-gray-400" : "text-gray-900"}`}>
            ${(isPaid ? invoice.total : amountDue).toFixed(2)}
          </p>
          <p className={`text-xs ${cfg.color}`}>{cfg.label}</p>
        </div>
        {!isPaid && invoice.status !== "void" && invoice.paymentToken && (
          <a
            href={`${appUrl}/pay/${invoice.paymentToken}`}
            className="flex items-center gap-1 rounded-md bg-green-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-green-700 transition"
          >
            Pay <ExternalLink className="size-3" />
          </a>
        )}
      </div>
    </div>
  );
}
