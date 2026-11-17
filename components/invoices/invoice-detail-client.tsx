"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ChevronRight,
  Send,
  CreditCard,
  Trash2,
  XCircle,
  CheckCircle2,
  DollarSign,
  Banknote,
  Mail,
  ShieldAlert,
  MapPin,
  Bug,
  FlaskConical,
  User,
} from "lucide-react";

interface CustomerRef {
  first_name: string;
  last_name: string;
  email: string | null;
  phone: string | null;
  address_line1: string | null;
  address_city: string | null;
  address_state: string | null;
  address_zip: string | null;
  stripe_customer_id: string | null;
  card_on_file: boolean;
}

interface LineItem {
  id: string;
  description: string;
  quantity: number;
  unit_price: number;
  total: number;
}

interface Chemical {
  name: string;
  active_ingredient: string;
  epa_number: string;
}

interface AdditionalInfo {
  technician?: string;
  chemicals?: Chemical[];
  issues_targeted?: string;
  locations_treated?: string;
}

interface Invoice {
  id: string;
  invoice_number: string;
  status: string;
  subtotal: number;
  tax_rate: number;
  tax_amount: number;
  total: number;
  amount_paid: number;
  payment_method: string | null;
  payment_reference: string | null;
  due_date: string | null;
  sent_at: string | null;
  paid_at: string | null;
  notes: string | null;
  additional_info: AdditionalInfo | null;
  created_at: string;
  customer: CustomerRef | CustomerRef[];
}

const statusConfig: Record<string, { label: string; color: string }> = {
  draft: { label: "Draft", color: "bg-gray-100 text-gray-700" },
  sent: { label: "Sent", color: "bg-blue-100 text-blue-700" },
  paid: { label: "Paid", color: "bg-green-100 text-green-700" },
  overdue: { label: "Overdue", color: "bg-red-100 text-red-700" },
  void: { label: "Void", color: "bg-gray-100 text-gray-400" },
};

const paymentMethods = [
  { value: "cash", label: "Cash" },
  { value: "check", label: "Check" },
  { value: "zelle", label: "Zelle" },
  { value: "ach", label: "Bank Transfer / ACH" },
  { value: "card", label: "Card (manual)" },
  { value: "other", label: "Other" },
];

function SectionHeader({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-t-lg bg-foreground px-4 py-2.5">
      <h3 className="text-sm font-semibold text-background">{children}</h3>
    </div>
  );
}

export function InvoiceDetailClient({
  invoice,
  lineItems,
  stripeEnabled,
  companyName,
  companyPhone,
}: {
  invoice: Invoice;
  lineItems: LineItem[];
  stripeEnabled: boolean;
  companyName: string;
  companyPhone: string | null;
}) {
  const router = useRouter();
  const [acting, setActing] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmVoid, setConfirmVoid] = useState(false);
  const [confirmMarkSent, setConfirmMarkSent] = useState(false);
  const [showMarkPaid, setShowMarkPaid] = useState(false);
  const [payMethod, setPayMethod] = useState("cash");
  const [payRef, setPayRef] = useState("");
  const [showCredit, setShowCredit] = useState(false);
  const [creditType, setCreditType] = useState<"discount" | "credit">("discount");
  const [creditAmount, setCreditAmount] = useState("");
  const [creditDesc, setCreditDesc] = useState("");

  const cust = Array.isArray(invoice.customer) ? invoice.customer[0] : invoice.customer;
  const cfg = statusConfig[invoice.status] ?? statusConfig.draft;
  const isUnpaid = invoice.status !== "paid" && invoice.status !== "void";
  const info = invoice.additional_info;
  const hasInfo = info && (info.technician || info.chemicals?.length || info.issues_targeted || info.locations_treated);

  async function doAction(action: string, body?: Record<string, unknown>) {
    setActing(action);
    setActionError(null);
    try {
      const res = await fetch(`/api/invoices/${invoice.id}/${action}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body ?? {}),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setActionError(data.error || `Failed to ${action}`);
        return;
      }
      setShowMarkPaid(false);
      router.refresh();
    } finally {
      setActing(null);
    }
  }

  async function doDelete() {
    setActing("delete");
    setActionError(null);
    try {
      const res = await fetch(`/api/invoices/${invoice.id}`, { method: "DELETE" });
      if (res.ok) {
        router.push("/invoices");
      } else {
        const data = await res.json().catch(() => ({}));
        setActionError(data.error || "Delete failed");
      }
    } finally {
      setActing(null);
    }
  }

  const serviceDate = new Date(invoice.created_at).toLocaleDateString("en-US", {
    weekday: "long",
    month: "numeric",
    day: "numeric",
  });

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-1.5 text-sm text-muted-foreground">
        <Link href="/invoices" className="hover:text-foreground transition-colors">Invoices</Link>
        <ChevronRight className="size-3.5" />
        <span className="font-medium text-foreground">{invoice.invoice_number}</span>
      </nav>

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight">{invoice.invoice_number}</h1>
            <Badge className={cfg.color}>{cfg.label}</Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            Created {new Date(invoice.created_at).toLocaleDateString("en-US", {
              month: "long",
              day: "numeric",
              year: "numeric",
            })}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isUnpaid && (
            <Button
              size="sm"
              className="gap-1.5 pointer-coarse:h-11"
              onClick={() => setShowMarkPaid(true)}
            >
              <DollarSign className="size-3.5" />
              Mark Paid
            </Button>
          )}
          {invoice.status === "draft" && (
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5 pointer-coarse:h-11"
              onClick={() => setConfirmMarkSent(true)}
              disabled={acting !== null}
            >
              <Send className="size-3.5" />
              Mark as sent
            </Button>
          )}
          {isUnpaid && (
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5 pointer-coarse:h-11"
              onClick={() => setShowCredit(!showCredit)}
            >
              <Banknote className="size-3.5" />
              Adjust
            </Button>
          )}
          {isUnpaid && (
            <Button
              variant="ghost"
              size="sm"
              className="gap-1.5 text-muted-foreground pointer-coarse:h-11"
              onClick={() => setConfirmVoid(true)}
              disabled={acting !== null}
            >
              <XCircle className="size-3.5" />
              Void
            </Button>
          )}
        </div>
      </div>

      {actionError && (
        <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {actionError}
        </p>
      )}

      {/* Mark Paid dialog */}
      {showMarkPaid && (
        <Card className="border-green-200 bg-green-50/30">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm">
              <Banknote className="size-4 text-green-600" />
              Record Payment — ${invoice.total.toFixed(2)}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap items-end gap-3">
              <div className="min-w-[160px]">
                <label className="mb-1 block text-xs font-medium text-muted-foreground">Method</label>
                <Select value={payMethod} onValueChange={(v) => v && setPayMethod(v as string)}>
                  <SelectTrigger className="h-9">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {paymentMethods.map((m) => (
                      <SelectItem key={m.value} value={m.value}>
                        {m.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="min-w-[160px] flex-1">
                <label className="mb-1 block text-xs font-medium text-muted-foreground">
                  Reference # (optional)
                </label>
                <Input
                  className="h-9"
                  value={payRef}
                  onChange={(e) => setPayRef(e.target.value)}
                  placeholder="Check #, confirmation, etc."
                />
              </div>
              <Button
                size="sm"
                className="h-9 gap-1.5"
                onClick={() =>
                  doAction("mark-paid", {
                    payment_method: payMethod,
                    payment_reference: payRef || null,
                  })
                }
                disabled={acting !== null}
              >
                <CheckCircle2 className="size-3.5" />
                {acting === "mark-paid" ? "Saving..." : "Confirm Payment"}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="h-9"
                onClick={() => setShowMarkPaid(false)}
              >
                Cancel
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Credit / Discount adjustment */}
      {showCredit && (
        <Card className="border-amber-200 bg-amber-50/30">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm">
              <Banknote className="size-4 text-amber-600" />
              Adjust Invoice
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap items-end gap-3">
              <div className="min-w-[140px]">
                <label className="mb-1 block text-xs font-medium text-muted-foreground">Type</label>
                <Select value={creditType} onValueChange={(v) => setCreditType(v as "discount" | "credit")}>
                  <SelectTrigger className="h-9">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="discount">Discount</SelectItem>
                    <SelectItem value="credit">Credit / Payment</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="w-28">
                <label className="mb-1 block text-xs font-medium text-muted-foreground">Amount ($)</label>
                <Input
                  className="h-9"
                  type="number"
                  step="0.01"
                  min="0"
                  value={creditAmount}
                  onChange={(e) => setCreditAmount(e.target.value)}
                  placeholder="0.00"
                />
              </div>
              <div className="min-w-[160px] flex-1">
                <label className="mb-1 block text-xs font-medium text-muted-foreground">Description (optional)</label>
                <Input
                  className="h-9"
                  value={creditDesc}
                  onChange={(e) => setCreditDesc(e.target.value)}
                  placeholder={creditType === "discount" ? "e.g. 10% loyalty discount" : "e.g. Account credit"}
                />
              </div>
              <Button
                size="sm"
                className="h-9 gap-1.5"
                onClick={async () => {
                  const amt = parseFloat(creditAmount);
                  if (!amt || amt <= 0) return;
                  await doAction("credit", { type: creditType, amount: amt, description: creditDesc || undefined });
                  setShowCredit(false);
                  setCreditAmount("");
                  setCreditDesc("");
                }}
                disabled={acting !== null || !creditAmount || parseFloat(creditAmount) <= 0}
              >
                {acting === "credit" ? "Applying..." : "Apply"}
              </Button>
              <Button variant="ghost" size="sm" className="h-9" onClick={() => setShowCredit(false)}>
                Cancel
              </Button>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              {creditType === "discount"
                ? "Adds a negative line item and reduces the invoice total."
                : "Applies a credit toward the balance. Marks paid if fully covered."}
            </p>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Main invoice content */}
        <div className="space-y-4 lg:col-span-2">

          {/* Completed Service section */}
          {info?.technician && (
            <Card className="overflow-hidden">
              <SectionHeader>Completed Service</SectionHeader>
              <CardContent className="p-5">
                <div className="flex items-start gap-3">
                  <div className="flex size-10 items-center justify-center rounded-full bg-muted">
                    <User className="size-5 text-muted-foreground" />
                  </div>
                  <div>
                    <p className="text-sm">
                      My name is <strong>{info.technician}</strong>, I recently performed a pest control treatment on your home on <strong>{serviceDate}</strong>.
                    </p>
                    <p className="mt-2 text-sm text-muted-foreground">
                      We strive to provide our customers the best possible service. Thank you for choosing us to be your pest professionals!
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Products Used */}
          {info?.chemicals && info.chemicals.length > 0 && (
            <Card className="overflow-hidden">
              <SectionHeader>Products Used</SectionHeader>
              <CardContent className="divide-y p-0">
                {info.chemicals.map((chem, i) => (
                  <div key={i} className="px-5 py-3">
                    <div className="flex items-center gap-2">
                      <FlaskConical className="size-3.5 text-muted-foreground" />
                      <span className="text-sm font-semibold">{chem.name}</span>
                      {chem.active_ingredient && (
                        <span className="text-sm text-blue-600">({chem.active_ingredient})</span>
                      )}
                    </div>
                    {chem.epa_number && (
                      <p className="mt-0.5 pl-5.5 text-xs text-muted-foreground">EPA # {chem.epa_number}</p>
                    )}
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {/* Issues Targeted */}
          {info?.issues_targeted && (
            <Card className="overflow-hidden">
              <SectionHeader>Issues Targeted</SectionHeader>
              <CardContent className="p-5">
                <div className="flex items-center gap-2">
                  <Bug className="size-3.5 text-muted-foreground" />
                  <p className="text-sm">{info.issues_targeted}</p>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Locations Treated */}
          {info?.locations_treated && (
            <Card className="overflow-hidden">
              <SectionHeader>Locations Treated</SectionHeader>
              <CardContent className="p-5">
                <div className="flex items-center gap-2">
                  <MapPin className="size-3.5 text-muted-foreground" />
                  <p className="text-sm">{info.locations_treated}</p>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Caution notice — show when chemicals are present */}
          {info?.chemicals && info.chemicals.length > 0 && (
            <Card className="overflow-hidden">
              <SectionHeader>Caution</SectionHeader>
              <CardContent className="p-5">
                <div className="flex items-start gap-2">
                  <ShieldAlert className="mt-0.5 size-4 shrink-0 text-amber-500" />
                  <p className="text-xs text-muted-foreground">
                    {companyName} is committed to the safety of our customers and our environment. All materials used by {companyName} have been registered by the Environmental Protection Agency. Please avoid unnecessary contact with materials and comply with all instructions and recommendations from our technicians. Thanks for your patronage! National Emergency Poison Control: (800) 222-1222
                  </p>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Invoice Items */}
          <Card className="overflow-hidden">
            <div className="flex items-center justify-between rounded-t-lg bg-foreground px-4 py-2.5">
              <h3 className="text-sm font-semibold text-background">Invoice Items</h3>
              <div className="text-right">
                <p className="text-lg font-bold text-background">${(invoice.total - invoice.amount_paid).toFixed(2)}</p>
                <p className="text-[10px] text-background/70">Amount Due</p>
              </div>
            </div>
            <CardContent className="p-5">
              {/* Bill to */}
              <div className="mb-4 text-sm">
                <p className="font-medium">
                  {cust ? `${cust.first_name} ${cust.last_name}` : "—"}
                </p>
                {cust?.address_line1 && (
                  <p className="text-muted-foreground">
                    {cust.address_line1}
                    {cust.address_city && `, ${cust.address_city}`}
                    {cust.address_state && ` ${cust.address_state}`}
                    {cust.address_zip && ` ${cust.address_zip}`}
                  </p>
                )}
                {cust?.phone && (
                  <p className="text-muted-foreground">{cust.phone}</p>
                )}
                {cust?.email && (
                  <p className="text-muted-foreground">{cust.email}</p>
                )}
              </div>

              {/* Line items */}
              <div className="divide-y">
                {lineItems.map((li) => (
                  <div key={li.id} className="flex items-center justify-between py-3">
                    <span className="text-sm">{li.description}</span>
                    <span className="text-sm font-medium">${li.total.toFixed(2)}</span>
                  </div>
                ))}
              </div>

              {/* Totals */}
              <div className="mt-3 space-y-2 border-t pt-3">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Subtotal</span>
                  <span>${invoice.subtotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Tax ({(invoice.tax_rate * 100).toFixed(2)}%)</span>
                  <span>${invoice.tax_amount.toFixed(2)}</span>
                </div>
                <div className="flex justify-between border-t pt-2 font-semibold">
                  <span>Service Total</span>
                  <span>${invoice.total.toFixed(2)}</span>
                </div>
                {invoice.amount_paid > 0 && (
                  <div className="flex justify-between text-sm text-muted-foreground">
                    <span>Previous Payments</span>
                    <span>-${invoice.amount_paid.toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between border-t pt-2 text-base font-bold">
                  <span>Amount Due</span>
                  <span>${(invoice.total - invoice.amount_paid).toFixed(2)}</span>
                </div>
              </div>

              {invoice.notes && (
                <div className="mt-4 rounded-lg bg-muted/50 p-3">
                  <p className="mb-1 text-xs font-medium text-muted-foreground">Notes</p>
                  <p className="text-sm">{invoice.notes}</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Sidebar */}
        <div className="space-y-4">
          {/* Email Invoice — prominent CTA */}
          {cust?.email && isUnpaid && (
            <Card className="border-blue-200 bg-blue-50/30">
              <CardContent className="p-4">
                <Button
                  className="w-full gap-2"
                  onClick={() => doAction("send")}
                  disabled={acting !== null}
                >
                  <Mail className="size-4" />
                  {acting === "send"
                    ? "Sending..."
                    : invoice.status === "sent" || invoice.status === "overdue"
                    ? "Resend Invoice"
                    : "Email Invoice"}
                </Button>
                <p className="mt-2 text-center text-xs text-muted-foreground">
                  to {cust.first_name} at <strong>{cust.email}</strong>
                </p>
              </CardContent>
            </Card>
          )}

          {!cust?.email && isUnpaid && (
            <Card className="border-amber-200 bg-amber-50/30">
              <CardContent className="p-4">
                <p className="text-xs text-amber-700">
                  <strong>No email on file.</strong> Add an email to this customer&apos;s profile to send invoices.
                </p>
              </CardContent>
            </Card>
          )}

          {/* Stripe charge card */}
          {stripeEnabled && cust?.card_on_file && isUnpaid && (
            <Button
              variant="outline"
              size="sm"
              className="w-full gap-1.5"
              onClick={() => doAction("charge")}
              disabled={acting !== null}
            >
              <CreditCard className="size-3.5" />
              {acting === "charge" ? "Charging..." : "Charge Card on File"}
            </Button>
          )}

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Status</span>
                <Badge className={cfg.color}>{cfg.label}</Badge>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Due Date</span>
                <span>
                  {invoice.due_date
                    ? new Date(invoice.due_date + "T00:00:00").toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })
                    : "—"}
                </span>
              </div>
              {invoice.sent_at && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Sent</span>
                  <span>{new Date(invoice.sent_at).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</span>
                </div>
              )}
              {invoice.paid_at && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Paid</span>
                  <span>{new Date(invoice.paid_at).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</span>
                </div>
              )}
              {invoice.payment_method && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Method</span>
                  <span className="capitalize">{invoice.payment_method}</span>
                </div>
              )}
              {invoice.payment_reference && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Ref #</span>
                  <span className="font-mono text-xs">{invoice.payment_reference}</span>
                </div>
              )}
            </CardContent>
          </Card>

          {invoice.status === "paid" && (
            <Card className="border-green-200 bg-green-50/50">
              <CardContent className="flex items-center gap-3 p-4">
                <CheckCircle2 className="size-5 text-green-600" />
                <div>
                  <p className="text-sm font-medium text-green-800">Payment received</p>
                  <p className="text-xs text-green-600">
                    ${invoice.amount_paid.toFixed(2)}
                    {invoice.payment_method && ` via ${invoice.payment_method}`}
                  </p>
                </div>
              </CardContent>
            </Card>
          )}

          {!stripeEnabled && isUnpaid && (
            <Card className="border-blue-100 bg-blue-50/30">
              <CardContent className="p-4">
                <p className="text-xs text-blue-700">
                  <strong>Tip:</strong> Connect Stripe in Settings to add a &ldquo;Pay Now&rdquo; link to invoice emails and charge cards on file.
                </p>
              </CardContent>
            </Card>
          )}

          {isUnpaid && (
            <>
              {confirmDelete ? (
                <div className="flex gap-2">
                  <Button
                    variant="destructive"
                    size="sm"
                    className="flex-1"
                    onClick={doDelete}
                    disabled={acting !== null}
                  >
                    Confirm Delete
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setConfirmDelete(false)}
                  >
                    Cancel
                  </Button>
                </div>
              ) : (
                <Button
                  variant="ghost"
                  size="sm"
                  className="w-full gap-1.5 text-destructive hover:text-destructive"
                  onClick={() => setConfirmDelete(true)}
                >
                  <Trash2 className="size-3.5" />
                  Delete Invoice
                </Button>
              )}
            </>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={confirmMarkSent}
        onOpenChange={setConfirmMarkSent}
        title="Mark as sent?"
        description={
          <>
            This marks <span className="font-medium text-foreground">{invoice.invoice_number}</span> as sent
            without emailing the customer. It then counts as owed and becomes overdue after its due date.
            A sent invoice can no longer be edited.
          </>
        }
        confirmLabel="Mark as sent"
        busyLabel="Saving..."
        confirmVariant="default"
        onConfirm={async () => {
          await doAction("mark-sent");
          setConfirmMarkSent(false);
        }}
      />

      <ConfirmDialog
        open={confirmVoid}
        onOpenChange={setConfirmVoid}
        title="Void invoice?"
        description={
          <>
            This voids <span className="font-medium text-foreground">{invoice.invoice_number}</span>. A voided
            invoice cannot be paid, edited or sent, and this cannot be undone.
          </>
        }
        confirmLabel="Void invoice"
        busyLabel="Voiding..."
        onConfirm={async () => {
          await doAction("void");
          setConfirmVoid(false);
        }}
      />
    </div>
  );
}
