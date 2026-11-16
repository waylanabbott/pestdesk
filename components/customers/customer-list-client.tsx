"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Search,
  Plus,
  UserCheck,
  UserX,
  CreditCard,
  UsersRound,
  Trash2,
  UserPlus,
  ArrowRightLeft,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { formatPhone, formatAddress } from "@/lib/utils";

interface ServicePlan {
  id: string;
  interval: string;
  next_service_date: string;
  status: string;
  service: { name: string } | { name: string }[] | null;
}

export interface Customer {
  id: string;
  company_id: string;
  first_name: string;
  last_name: string;
  email: string | null;
  phone: string | null;
  address_line1: string;
  address_city: string;
  address_state: string;
  address_zip: string;
  status: string;
  card_on_file: boolean;
  source: string;
  created_at: string;
  service_plans: ServicePlan[];
}

const STATUS_TABS = [
  { value: "all", label: "All" },
  { value: "active", label: "Active" },
  { value: "past_due", label: "Past Due" },
  { value: "inactive", label: "Inactive" },
  { value: "cancelled", label: "Cancelled" },
];

function statusColor(s: string) {
  if (s === "active") return "bg-green-100 text-green-800";
  if (s === "inactive") return "bg-yellow-100 text-yellow-800";
  return "bg-red-100 text-red-800";
}

function getServiceName(plan: ServicePlan): string {
  if (!plan.service) return "Service";
  if (Array.isArray(plan.service)) return plan.service[0]?.name ?? "Service";
  return plan.service.name;
}

export function CustomerListClient({
  customers: initial,
  companyId,
  pastDueCustomerIds = [],
  initialFilter,
}: {
  customers: Customer[];
  companyId: string;
  pastDueCustomerIds?: string[];
  initialFilter?: string;
}) {
  const router = useRouter();
  const [customers, setCustomers] = useState<Customer[]>(initial);
  const [deleteTarget, setDeleteTarget] = useState<Customer | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [search, setSearch] = useState("");
  const pastDueSet = useMemo(() => new Set(pastDueCustomerIds), [pastDueCustomerIds]);
  const [activeTab, setActiveTab] = useState(initialFilter === "past_due" ? "past_due" : "all");

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return customers.filter((c) => {
      if (activeTab === "past_due") {
        if (!pastDueSet.has(c.id)) return false;
      } else if (activeTab !== "all" && c.status !== activeTab) {
        return false;
      }
      if (q) {
        const name = `${c.first_name} ${c.last_name}`.toLowerCase();
        const addr = `${c.address_line1} ${c.address_city}`.toLowerCase();
        const phone = (c.phone ?? "").toLowerCase();
        return name.includes(q) || addr.includes(q) || phone.includes(q);
      }
      return true;
    });
  }, [customers, search, activeTab, pastDueSet]);

  const activePlan = (c: Customer) =>
    c.service_plans?.find((p) => p.status === "active");

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    const res = await fetch(`/api/customers/${deleteTarget.id}`, { method: "DELETE" });
    if (res.ok) {
      setCustomers((prev) => prev.filter((c) => c.id !== deleteTarget.id));
      setDeleteTarget(null);
    }
    setDeleting(false);
  }

  return (
    // A single minmax(0, 1fr) track keeps wide children (tabs, long names) from stretching the page.
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight">Customers</h1>
          <p className="text-sm text-muted-foreground">
            Manage your customer base and service plans
          </p>
        </div>
        <Link href="/customers/new" className="shrink-0">
          <Button size="sm" className="gap-1.5 pointer-coarse:h-11 pointer-coarse:px-3">
            <Plus className="size-4" />
            Add Customer
          </Button>
        </Link>
      </div>

      <div className="relative">
        <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Search by name, address, or phone..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9"
        />
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList
          variant="line"
          className="w-full justify-start overflow-x-auto overflow-y-hidden pb-1.5 group-data-horizontal/tabs:h-auto"
        >
          {STATUS_TABS.map((tab) => (
            <TabsTrigger
              key={tab.value}
              value={tab.value}
              className="flex-none pointer-coarse:min-h-11 pointer-coarse:px-3"
            >
              {tab.label}
              {tab.value !== "all" && (
                <span className="ml-1 text-xs text-muted-foreground">
                  {tab.value === "past_due"
                    ? pastDueSet.size
                    : customers.filter((c) => c.status === tab.value).length}
                </span>
              )}
            </TabsTrigger>
          ))}
        </TabsList>

        {STATUS_TABS.map((tab) => (
          <TabsContent key={tab.value} value={tab.value}>
            {filtered.length === 0 ? (
              customers.length === 0 ? (
                <Card className="border-dashed">
                  <CardContent className="py-10">
                    <div className="mx-auto max-w-sm text-center">
                      <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-full bg-primary/10">
                        <UsersRound className="size-6 text-primary" />
                      </div>
                      <h3 className="text-base font-semibold">No customers yet</h3>
                      <p className="mt-1 text-sm text-muted-foreground">
                        Add your first customer manually or convert a booked lead.
                      </p>
                      <div className="mt-6 grid gap-3 sm:grid-cols-2">
                        <Link
                          href="/customers/new"
                          className="flex items-center gap-2.5 rounded-lg border bg-card p-3 text-left text-sm transition-colors hover:bg-muted/50"
                        >
                          <div className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary/10">
                            <UserPlus className="size-4 text-primary" />
                          </div>
                          <div>
                            <p className="font-medium">Add customer</p>
                            <p className="text-xs text-muted-foreground">Create manually</p>
                          </div>
                        </Link>
                        <Link
                          href="/leads"
                          className="flex items-center gap-2.5 rounded-lg border bg-card p-3 text-left text-sm transition-colors hover:bg-muted/50"
                        >
                          <div className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary/10">
                            <ArrowRightLeft className="size-4 text-primary" />
                          </div>
                          <div>
                            <p className="font-medium">Convert a lead</p>
                            <p className="text-xs text-muted-foreground">From booked leads</p>
                          </div>
                        </Link>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ) : (
                <div className="flex flex-col items-center justify-center gap-2 py-8 text-center">
                  <UsersRound className="size-8 text-muted-foreground/40" />
                  <p className="text-sm text-muted-foreground">
                    No matching customers. Try adjusting your search or filter.
                  </p>
                </div>
              )
            ) : (
              <div className="divide-y overflow-hidden rounded-xl border bg-card">
                {/* Same row system as the Leads list; widths here match the row below. */}
                <div className="hidden items-center gap-3 bg-muted/40 px-3 py-1.5 text-xs font-medium text-muted-foreground md:flex">
                  <span className="w-7 shrink-0" />
                  {/* Compact widths from md so tablets keep every column; roomier from xl. */}
                  <div className="flex min-w-0 flex-1 items-center gap-3 xl:gap-4">
                    <span className="w-44 shrink-0 xl:w-64">Customer</span>
                    <span className="min-w-0 flex-1">Address</span>
                    <span className="w-24 shrink-0 xl:w-32">Phone</span>
                    <span className="w-32 shrink-0 xl:w-44">Next service</span>
                  </div>
                  <span className="w-[7.5rem] shrink-0" />
                </div>
                {filtered.map((c) => {
                  const plan = activePlan(c);
                  return (
                    <div
                      key={c.id}
                      className="flex flex-col gap-1 px-3 py-2 transition-colors hover:bg-muted/50 sm:flex-row sm:items-center sm:gap-3"
                    >
                      <Link
                        href={`/customers/${c.id}`}
                        className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                      >
                        <div
                          className="flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-[11px] font-semibold text-muted-foreground uppercase"
                          aria-hidden="true"
                        >
                          {c.first_name.charAt(0)}
                          {c.last_name.charAt(0)}
                        </div>

                        <div className="min-w-0 flex-1 md:flex md:items-center md:gap-3 xl:gap-4">
                          <div className="flex min-w-0 items-center gap-2 md:w-44 md:shrink-0 xl:w-64">
                            <span className="truncate text-sm font-medium">
                              {c.first_name} {c.last_name}
                            </span>
                            <Badge
                              variant="secondary"
                              className={`shrink-0 text-[10px] ${statusColor(c.status)}`}
                            >
                              {c.status}
                            </Badge>
                          </div>

                          <div className="flex min-w-0 items-center gap-3 text-xs text-muted-foreground md:contents">
                            <span className="truncate md:min-w-0 md:flex-1" title={formatAddress(c)}>
                              {formatAddress(c)}
                            </span>
                            {c.phone ? (
                              <span className="shrink-0 whitespace-nowrap tabular-nums md:w-24 xl:w-32">
                                {formatPhone(c.phone)}
                              </span>
                            ) : (
                              <span className="hidden md:block md:w-24 md:shrink-0 xl:w-32">—</span>
                            )}
                          </div>

                          <span className="hidden w-32 shrink-0 truncate text-xs text-muted-foreground md:block xl:w-44">
                            {plan ? (
                              <>
                                {plan.next_service_date} &middot; {getServiceName(plan)}
                              </>
                            ) : (
                              "—"
                            )}
                          </span>
                        </div>
                      </Link>

                      <div className="flex shrink-0 items-center gap-1 pl-10 text-xs text-muted-foreground sm:w-[7.5rem] sm:justify-end sm:pl-0">
                        {/* Not a button: shows whether a card is saved for this customer. */}
                        <span
                          className="flex items-center gap-1.5"
                          title={c.card_on_file ? "Card on file" : "No card on file"}
                        >
                          {c.card_on_file ? (
                            <CreditCard className="size-4 text-green-600" />
                          ) : (
                            <CreditCard className="size-4 text-muted-foreground/30" />
                          )}
                          <span className="sm:sr-only">
                            {c.card_on_file ? "Card on file" : "No card on file"}
                          </span>
                        </span>
                        {/* Delete is set apart: far end of the row on a phone, behind a divider otherwise. */}
                        <span className="ml-auto flex items-center sm:ml-2 sm:border-l sm:pl-2">
                          <button
                            className="inline-flex h-7 items-center justify-center gap-1 rounded-md border border-transparent px-2.5 text-[0.8rem] font-medium text-muted-foreground outline-none transition-colors hover:bg-red-50 hover:text-red-600 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 active:bg-red-100 pointer-coarse:h-11 pointer-coarse:px-3"
                            onClick={(e) => { e.preventDefault(); setDeleteTarget(c); }}
                            title="Delete customer"
                          >
                            <Trash2 className="size-3.5" />
                            Delete
                          </button>
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </TabsContent>
        ))}
      </Tabs>

      <Dialog open={!!deleteTarget} onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete customer?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            This will permanently remove{" "}
            <span className="font-medium text-foreground">
              {deleteTarget?.first_name} {deleteTarget?.last_name}
            </span>{" "}
            and all their service plans, visits, and invoices. This cannot be undone.
          </p>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" size="sm" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={handleDelete}
              disabled={deleting}
            >
              {deleting ? "Deleting..." : "Delete customer"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
