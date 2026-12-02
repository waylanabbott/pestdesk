"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ChevronRight,
  Save,
  Plus,
  CreditCard,
  Pause,
  XCircle,
  Play,
  CheckCircle2,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { cn, formatPhone, normalizePhone, formatAddress } from "@/lib/utils";
import { describeRecurrence } from "@/lib/recurrence";
import { VisitProducts } from "@/components/visits/visit-products";
import { VisitActions } from "@/components/visits/visit-actions";
import { CustomerContracts } from "@/components/contracts/customer-contracts";
import { CardOnFileForm } from "@/components/customers/card-on-file-form";

interface Service {
  id: string;
  name: string;
  base_price: number | null;
  recurring_price: number | null;
  is_recurring: boolean;
}

interface ServiceRef {
  name: string;
}

interface ServicePlan {
  id: string;
  service_id: string;
  interval: string;
  price: number;
  next_service_date: string;
  last_service_date: string | null;
  status: string;
  auto_charge: boolean;
  recurrence_type: string | null;
  recurrence_day: number | null;
  recurrence_week: number | null;
  preferred_time_slot: string | null;
  preferred_tech: string | null;
  service: ServiceRef | ServiceRef[] | null;
}

interface ServiceVisit {
  id: string;
  service_id: string | null;
  service_plan_id: string | null;
  assigned_tech: string | null;
  scheduled_date: string;
  scheduled_time_slot: string | null;
  status: string;
  completed_at: string | null;
  amount_charged: number | null;
  payment_status: string;
  notes: string | null;
  tech_notes: string | null;
  service: ServiceRef | ServiceRef[] | null;
}

interface Customer {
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
  notes: string | null;
  access_notes: string | null;
  status: string;
  card_on_file: boolean;
  card_last4: string | null;
  card_brand: string | null;
  card_exp_month: number | null;
  card_exp_year: number | null;
  stripe_customer_id: string | null;
}

function CardExpiryBadge({ month, year }: { month: number; year: number }) {
  const now = new Date();
  const cm = now.getMonth() + 1;
  const cy = now.getFullYear();
  const isExpired = year < cy || (year === cy && month < cm);
  const isExpiringSoon =
    !isExpired &&
    (year < cy || (year === cy && month <= cm + 2));

  if (isExpired) {
    return (
      <Badge variant="secondary" className="text-[10px] bg-red-100 text-red-800">
        Expired
      </Badge>
    );
  }
  if (isExpiringSoon) {
    return (
      <Badge variant="secondary" className="text-[10px] bg-amber-100 text-amber-800">
        Expiring soon
      </Badge>
    );
  }
  return null;
}

function svcName(s: ServiceRef | ServiceRef[] | null): string {
  if (!s) return "Service";
  if (Array.isArray(s)) return s[0]?.name ?? "Service";
  return s.name;
}

function statusColor(s: string) {
  if (s === "active") return "bg-green-100 text-green-800";
  if (s === "inactive" || s === "paused")
    return "bg-yellow-100 text-yellow-800";
  return "bg-red-100 text-red-800";
}

function visitStatusColor(s: string) {
  switch (s) {
    case "scheduled":
      return "bg-blue-100 text-blue-800";
    case "en_route":
    case "in_progress":
      return "bg-yellow-100 text-yellow-800";
    case "completed":
      return "bg-green-100 text-green-800";
    case "cancelled":
    case "no_show":
      return "bg-red-100 text-red-800";
    default:
      return "bg-gray-100 text-gray-800";
  }
}

function paymentColor(s: string) {
  if (s === "charged") return "text-green-600";
  if (s === "failed") return "text-red-600";
  if (s === "waived") return "text-muted-foreground";
  return "text-yellow-600";
}

export function CustomerDetail({
  customer: initial,
  plans: initialPlans,
  visits: initialVisits,
  services,
}: {
  customer: Customer;
  plans: ServicePlan[];
  visits: ServiceVisit[];
  services: Service[];
}) {
  const router = useRouter();
  const [customer, setCustomer] = useState(initial);
  const [plans, setPlans] = useState(initialPlans);
  // Read straight from props so router.refresh() shows a completed, moved or
  // cancelled visit without a page reload.
  const visits = initialVisits;
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ ...initial });
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [planOpen, setPlanOpen] = useState(false);
  const [newPlan, setNewPlan] = useState({
    service_id: "",
    interval: "quarterly",
    price: "",
    next_service_date: "",
    auto_charge: false,
    recurrence_type: "day_of_month" as "day_of_month" | "day_of_week",
    recurrence_day: "",
    recurrence_week: "",
    preferred_time_slot: "",
    preferred_tech: "",
  });

  async function saveCustomer() {
    setSaving(true);
    const res = await fetch(`/api/customers/${customer.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        first_name: form.first_name,
        last_name: form.last_name,
        email: form.email,
        phone: form.phone,
        address_line1: form.address_line1,
        address_city: form.address_city,
        address_state: form.address_state,
        address_zip: form.address_zip,
        notes: form.notes,
        access_notes: form.access_notes,
        status: form.status,
      }),
    });
    if (res.ok) {
      const updated = await res.json();
      setCustomer(updated);
      setEditing(false);
    }
    setSaving(false);
  }

  async function deleteCustomer() {
    setDeleting(true);
    const res = await fetch(`/api/customers/${customer.id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      router.push("/customers");
    }
    setDeleting(false);
  }

  async function addPlan() {
    const res = await fetch(`/api/customers/${customer.id}/service-plans`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        service_id: newPlan.service_id,
        interval: newPlan.interval,
        price: parseFloat(newPlan.price) || 0,
        next_service_date: newPlan.next_service_date,
        auto_charge: newPlan.auto_charge,
        recurrence_type: newPlan.recurrence_type,
        recurrence_day: newPlan.recurrence_day ? parseInt(newPlan.recurrence_day) : null,
        recurrence_week: newPlan.recurrence_type === "day_of_week" && newPlan.recurrence_week
          ? parseInt(newPlan.recurrence_week)
          : null,
        preferred_time_slot: newPlan.preferred_time_slot || null,
        preferred_tech: newPlan.preferred_tech || null,
      }),
    });
    if (res.ok) {
      const plan = await res.json();
      setPlans([plan, ...plans]);
      setPlanOpen(false);
      setNewPlan({
        service_id: "",
        interval: "quarterly",
        price: "",
        next_service_date: "",
        auto_charge: false,
        recurrence_type: "day_of_month",
        recurrence_day: "",
        recurrence_week: "",
        preferred_time_slot: "",
        preferred_tech: "",
      });
    }
  }

  const [cancelPlanTarget, setCancelPlanTarget] = useState<ServicePlan | null>(null);

  async function updatePlanStatus(planId: string, status: string) {
    const res = await fetch(
      `/api/customers/${customer.id}/service-plans/${planId}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      }
    );
    if (res.ok) {
      const updated = await res.json();
      setPlans(plans.map((p) => (p.id === planId ? updated : p)));
    }
  }

  async function completeVisit(visitId: string) {
    const res = await fetch(
      `/api/customers/${customer.id}/visits/${visitId}/complete`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      }
    );
    if (res.ok) {
      router.refresh();
    }
  }

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
      <nav className="flex min-w-0 items-center gap-1.5 text-sm text-muted-foreground">
        <Link href="/customers" className="hover:text-foreground transition-colors">Customers</Link>
        <ChevronRight className="size-3.5 shrink-0" />
        <span className="min-w-0 truncate font-medium text-foreground">{customer.first_name} {customer.last_name}</span>
      </nav>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <h1 className="min-w-0 text-2xl font-semibold tracking-tight wrap-anywhere">
          {customer.first_name} {customer.last_name}
        </h1>
        <Badge className={statusColor(customer.status)}>
          {customer.status}
        </Badge>
        <div className="flex w-full items-center justify-between gap-2 sm:ml-auto sm:w-auto">
          <Dialog open={planOpen} onOpenChange={setPlanOpen}>
            <DialogTrigger className="inline-flex h-9 items-center justify-center gap-2 rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground hover:bg-primary/90 pointer-coarse:h-11">
              <Plus className="size-4" /> Add Plan
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add Service Plan</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 pt-2">
                {/* Service */}
                <div>
                  <Label>Service</Label>
                  <Select
                    value={newPlan.service_id || undefined}
                    onValueChange={(v) => {
                      if (!v) return;
                      const svc = services.find((s) => s.id === v);
                      setNewPlan((prev) => ({
                        ...prev,
                        service_id: v,
                        price: String(svc?.recurring_price ?? svc?.base_price ?? ""),
                      }));
                    }}
                  >
                    <SelectTrigger className="w-full">
                      <span className={cn("flex flex-1 truncate text-left", !newPlan.service_id && "text-muted-foreground")}>
                        {newPlan.service_id
                          ? (services.find((s) => s.id === newPlan.service_id)?.name ?? "Service")
                          : "Select service..."}
                      </span>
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

                {/* Interval + Price */}
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <Label>Interval</Label>
                    <Select
                      value={newPlan.interval}
                      onValueChange={(v) => v && setNewPlan((prev) => ({ ...prev, interval: v }))}
                    >
                      <SelectTrigger className="w-full">
                        <span className="flex flex-1 truncate text-left capitalize">
                          {newPlan.interval.replace("_", "-")}
                        </span>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="monthly">Monthly</SelectItem>
                        <SelectItem value="bi_monthly">Every Other Month</SelectItem>
                        <SelectItem value="quarterly">Quarterly</SelectItem>
                        <SelectItem value="semi_annual">Semi-Annual</SelectItem>
                        <SelectItem value="annual">Annual</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Price ($)</Label>
                    <Input
                      type="number"
                      step="0.01"
                      value={newPlan.price}
                      onChange={(e) => setNewPlan((prev) => ({ ...prev, price: e.target.value }))}
                    />
                  </div>
                </div>

                {/* Recurrence Pattern */}
                <div className="rounded-lg border p-3 space-y-3">
                  <p className="text-sm font-medium">Schedule Pattern</p>
                  <div className="flex gap-3">
                    <label className="flex items-center gap-1.5 text-sm">
                      <input
                        type="radio"
                        name="recurrence_type"
                        checked={newPlan.recurrence_type === "day_of_month"}
                        onChange={() => setNewPlan((prev) => ({ ...prev, recurrence_type: "day_of_month", recurrence_week: "" }))}
                      />
                      Day of month
                    </label>
                    <label className="flex items-center gap-1.5 text-sm">
                      <input
                        type="radio"
                        name="recurrence_type"
                        checked={newPlan.recurrence_type === "day_of_week"}
                        onChange={() => setNewPlan((prev) => ({ ...prev, recurrence_type: "day_of_week" }))}
                      />
                      Day of week
                    </label>
                  </div>

                  {newPlan.recurrence_type === "day_of_month" ? (
                    <div>
                      <Label className="text-xs">Day of the month (1–31)</Label>
                      <Input
                        type="number"
                        min="1"
                        max="31"
                        placeholder="e.g. 5 for the 5th"
                        value={newPlan.recurrence_day}
                        onChange={(e) => setNewPlan((prev) => ({ ...prev, recurrence_day: e.target.value }))}
                      />
                      <p className="mt-1 text-xs text-muted-foreground">
                        {newPlan.recurrence_day
                          ? describeRecurrence({
                              interval: newPlan.interval,
                              recurrence_type: "day_of_month",
                              recurrence_day: parseInt(newPlan.recurrence_day),
                              recurrence_week: null,
                            })
                          : "e.g. \"the 5th, every month\""}
                      </p>
                    </div>
                  ) : (
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <Label className="text-xs">Which week</Label>
                        <Select
                          value={newPlan.recurrence_week || undefined}
                          onValueChange={(v) => v && setNewPlan((prev) => ({ ...prev, recurrence_week: v }))}
                        >
                          <SelectTrigger className="w-full">
                            <span className={cn("flex flex-1 truncate text-left", !newPlan.recurrence_week && "text-muted-foreground")}>
                              {newPlan.recurrence_week
                                ? ["", "First", "Second", "Third", "Fourth", "Last"][parseInt(newPlan.recurrence_week)] ?? "Select..."
                                : "Select week..."}
                            </span>
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="1">First</SelectItem>
                            <SelectItem value="2">Second</SelectItem>
                            <SelectItem value="3">Third</SelectItem>
                            <SelectItem value="4">Fourth</SelectItem>
                            <SelectItem value="5">Last</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <Label className="text-xs">Which day</Label>
                        <Select
                          value={newPlan.recurrence_day || undefined}
                          onValueChange={(v) => v && setNewPlan((prev) => ({ ...prev, recurrence_day: v }))}
                        >
                          <SelectTrigger className="w-full">
                            <span className={cn("flex flex-1 truncate text-left", !newPlan.recurrence_day && "text-muted-foreground")}>
                              {newPlan.recurrence_day
                                ? ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][parseInt(newPlan.recurrence_day)] ?? "Select..."
                                : "Select day..."}
                            </span>
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="1">Monday</SelectItem>
                            <SelectItem value="2">Tuesday</SelectItem>
                            <SelectItem value="3">Wednesday</SelectItem>
                            <SelectItem value="4">Thursday</SelectItem>
                            <SelectItem value="5">Friday</SelectItem>
                            <SelectItem value="6">Saturday</SelectItem>
                            <SelectItem value="0">Sunday</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <p className="sm:col-span-2 text-xs text-muted-foreground">
                        {newPlan.recurrence_day && newPlan.recurrence_week
                          ? describeRecurrence({
                              interval: newPlan.interval,
                              recurrence_type: "day_of_week",
                              recurrence_day: parseInt(newPlan.recurrence_day),
                              recurrence_week: parseInt(newPlan.recurrence_week),
                            })
                          : "e.g. \"first Thursday, every other month\""}
                      </p>
                    </div>
                  )}
                </div>

                {/* First Service Date */}
                <div>
                  <Label>First Service Date</Label>
                  <Input
                    type="date"
                    value={newPlan.next_service_date}
                    onChange={(e) => setNewPlan((prev) => ({ ...prev, next_service_date: e.target.value }))}
                  />
                </div>

                {/* Preferred Time + Tech */}
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <Label>Preferred Time</Label>
                    <Input
                      placeholder="e.g. 8:00 AM - 10:00 AM"
                      value={newPlan.preferred_time_slot}
                      onChange={(e) => setNewPlan((prev) => ({ ...prev, preferred_time_slot: e.target.value }))}
                    />
                  </div>
                  <div>
                    <Label>Preferred Tech</Label>
                    <Input
                      placeholder="Technician name"
                      value={newPlan.preferred_tech}
                      onChange={(e) => setNewPlan((prev) => ({ ...prev, preferred_tech: e.target.value }))}
                    />
                  </div>
                </div>

                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={newPlan.auto_charge}
                    onChange={(e) => setNewPlan((prev) => ({ ...prev, auto_charge: e.target.checked }))}
                  />
                  Auto-charge on completion
                </label>

                <Button
                  className="w-full"
                  onClick={addPlan}
                  disabled={!newPlan.service_id || !newPlan.next_service_date}
                >
                  Add Plan
                </Button>
              </div>
            </DialogContent>
          </Dialog>
          <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
            <DialogTrigger className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium text-destructive hover:bg-destructive/10 pointer-coarse:h-11">
              <Trash2 className="size-4" /> Delete
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Delete customer?</DialogTitle>
              </DialogHeader>
              <p className="text-sm text-muted-foreground">
                This will permanently remove{" "}
                <span className="font-medium text-foreground">
                  {customer.first_name} {customer.last_name}
                </span>{" "}
                and all their service plans, visits, and invoices. This cannot be
                undone.
              </p>
              <div className="flex justify-end gap-2 pt-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="pointer-coarse:h-11 pointer-coarse:px-3"
                  onClick={() => setDeleteOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  className="pointer-coarse:h-11 pointer-coarse:px-3"
                  onClick={deleteCustomer}
                  disabled={deleting}
                >
                  {deleting ? "Deleting..." : "Delete customer"}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <Tabs defaultValue="overview">
        <TabsList variant="line" className="w-full justify-start overflow-x-auto overflow-y-hidden pb-1.5 group-data-horizontal/tabs:h-auto">
          <TabsTrigger value="overview" className="flex-none pointer-coarse:min-h-11 pointer-coarse:px-3">Overview</TabsTrigger>
          <TabsTrigger value="plans" className="flex-none pointer-coarse:min-h-11 pointer-coarse:px-3">
            Service Plans
            <span className="ml-1 text-xs text-muted-foreground">
              {plans.filter((p) => p.status === "active").length}
            </span>
          </TabsTrigger>
          <TabsTrigger value="visits" className="flex-none pointer-coarse:min-h-11 pointer-coarse:px-3">
            Visits
            <span className="ml-1 text-xs text-muted-foreground">
              {visits.length}
            </span>
          </TabsTrigger>
          <TabsTrigger value="contracts" className="flex-none pointer-coarse:min-h-11 pointer-coarse:px-3">Contracts</TabsTrigger>
          <TabsTrigger value="billing" className="flex-none pointer-coarse:min-h-11 pointer-coarse:px-3">Billing</TabsTrigger>
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview">
          {/* Service History Summary */}
          <Card className="mb-4">
            <CardContent>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <div>
                  <p className="text-xs font-medium text-muted-foreground">Total Visits</p>
                  <p className="text-lg font-semibold tabular-nums">{visits.length}</p>
                </div>
                <div>
                  <p className="text-xs font-medium text-muted-foreground">Last Serviced</p>
                  <p className="text-lg font-semibold tabular-nums">
                    {visits.find((v) => v.status === "completed")?.scheduled_date ?? "Never"}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium text-muted-foreground">Next Visit</p>
                  <p className="text-lg font-semibold tabular-nums">
                    {visits.find((v) => v.status === "scheduled")?.scheduled_date ?? "None"}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium text-muted-foreground">Service Type</p>
                  <p className="text-lg font-semibold tabular-nums">
                    {plans.some((p) => p.status === "active") ? (
                      <span className="flex items-center gap-1.5">
                        <span className="size-2 rounded-full bg-green-500" />
                        Recurring
                      </span>
                    ) : visits.length > 0 ? (
                      "One-time"
                    ) : (
                      "No service"
                    )}
                  </p>
                </div>
              </div>
              {plans.filter((p) => p.status === "active").map((p) => (
                <div key={p.id} className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg bg-muted/50 px-3 py-2 text-sm text-muted-foreground">
                  <span className="font-medium text-foreground">{svcName(p.service)}</span>
                  <span>·</span>
                  <span className="capitalize">{describeRecurrence(p)}</span>
                  <span>·</span>
                  <span>${p.price}/visit</span>
                  {p.preferred_tech && (
                    <>
                      <span>·</span>
                      <span>Tech: {p.preferred_tech}</span>
                    </>
                  )}
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Customer Info</CardTitle>
              {editing ? (
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    className="pointer-coarse:h-11 pointer-coarse:px-3"
                    variant="outline"
                    onClick={() => {
                      setForm({ ...customer });
                      setEditing(false);
                    }}
                  >
                    Cancel
                  </Button>
                  <Button size="sm" className="pointer-coarse:h-11 pointer-coarse:px-3" onClick={saveCustomer} disabled={saving}>
                    <Save className="mr-1 size-3" />
                    {saving ? "Saving..." : "Save"}
                  </Button>
                </div>
              ) : (
                <Button
                  size="sm"
                  className="pointer-coarse:h-11 pointer-coarse:px-3"
                  variant="outline"
                  onClick={() => setEditing(true)}
                >
                  Edit
                </Button>
              )}
            </CardHeader>
            <CardContent className="space-y-4">
              {editing ? (
                <>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <Label>First Name</Label>
                      <Input
                        value={form.first_name}
                        onChange={(e) =>
                          setForm({ ...form, first_name: e.target.value })
                        }
                      />
                    </div>
                    <div>
                      <Label>Last Name</Label>
                      <Input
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
                        value={form.email ?? ""}
                        onChange={(e) =>
                          setForm({ ...form, email: e.target.value })
                        }
                      />
                    </div>
                    <div>
                      <Label>Phone</Label>
                      <Input
                        type="tel"
                        placeholder="(702) 555-1234"
                        value={formatPhone(form.phone) || (form.phone ?? "")}
                        onChange={(e) =>
                          setForm({ ...form, phone: normalizePhone(e.target.value) })
                        }
                      />
                    </div>
                  </div>
                  <div>
                    <Label>Address</Label>
                    <Input
                      value={form.address_line1}
                      onChange={(e) =>
                        setForm({ ...form, address_line1: e.target.value })
                      }
                    />
                  </div>
                  <div className="grid gap-4 sm:grid-cols-3">
                    <div>
                      <Label>City</Label>
                      <Input
                        value={form.address_city}
                        onChange={(e) =>
                          setForm({ ...form, address_city: e.target.value })
                        }
                      />
                    </div>
                    <div>
                      <Label>State</Label>
                      <Input
                        value={form.address_state}
                        onChange={(e) =>
                          setForm({ ...form, address_state: e.target.value })
                        }
                      />
                    </div>
                    <div>
                      <Label>ZIP</Label>
                      <Input
                        value={form.address_zip}
                        onChange={(e) =>
                          setForm({ ...form, address_zip: e.target.value })
                        }
                      />
                    </div>
                  </div>
                  <div>
                    <Label>Status</Label>
                    <Select
                      value={form.status}
                      onValueChange={(v) => v && setForm({ ...form, status: v })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="active">Active</SelectItem>
                        <SelectItem value="inactive">Inactive</SelectItem>
                        <SelectItem value="cancelled">Cancelled</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Notes</Label>
                    <Textarea
                      value={form.notes ?? ""}
                      onChange={(e) =>
                        setForm({ ...form, notes: e.target.value })
                      }
                      rows={3}
                    />
                  </div>
                  <div>
                    <Label htmlFor="access-notes">Gate and alarm codes</Label>
                    <Textarea
                      id="access-notes"
                      value={form.access_notes ?? ""}
                      onChange={(e) =>
                        setForm({ ...form, access_notes: e.target.value })
                      }
                      rows={2}
                      placeholder="Gate 4471#, alarm panel by back door"
                      aria-describedby="access-notes-help"
                    />
                    <p id="access-notes-help" className="mt-1 text-xs text-muted-foreground">
                      Stored encrypted. Keep codes here, not in Notes.
                    </p>
                  </div>
                </>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2">
                  <InfoRow label="Name" value={`${customer.first_name} ${customer.last_name}`} />
                  <InfoRow label="Email" value={customer.email} />
                  <InfoRow label="Phone" value={formatPhone(customer.phone)} />
                  <InfoRow label="Status" value={customer.status} />
                  <InfoRow
                    label="Address"
                    value={formatAddress(customer)}
                  />
                  <InfoRow
                    label="Card on File"
                    value={
                      customer.card_on_file
                        ? `${customer.card_brand ?? "Card"} ****${customer.card_last4 ?? "????"} ${customer.card_exp_month && customer.card_exp_year ? `(exp ${String(customer.card_exp_month).padStart(2, "0")}/${customer.card_exp_year})` : ""}`
                        : "No"
                    }
                  />
                  {customer.notes && (
                    <div className="sm:col-span-2">
                      <InfoRow label="Notes" value={customer.notes} />
                    </div>
                  )}
                  {customer.access_notes && (
                    <div className="sm:col-span-2">
                      <InfoRow label="Gate and alarm codes" value={customer.access_notes} />
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Service Plans Tab */}
        <TabsContent value="plans">
          <div className="space-y-4">
            {plans.length === 0 ? (
              <Card>
                <CardContent className="py-8 text-center text-sm text-muted-foreground">
                  No service plans yet. Add one to set up recurring service.
                </CardContent>
              </Card>
            ) : (
              plans.map((plan) => (
                <Card key={plan.id}>
                  <CardContent className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                    <div className="flex min-w-0 flex-col gap-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="font-medium">
                          {svcName(plan.service)}
                        </span>
                        <Badge className={`text-[10px] ${statusColor(plan.status)}`}>
                          {plan.status}
                        </Badge>
                        {plan.auto_charge && (
                          <Badge variant="outline" className="text-[10px]">
                            Auto-charge
                          </Badge>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                        <span className="capitalize">{describeRecurrence(plan)}</span>
                        <span>${plan.price}/visit</span>
                        <span>Next: {plan.next_service_date}</span>
                        {plan.last_service_date && (
                          <span>Last: {plan.last_service_date}</span>
                        )}
                        {plan.preferred_tech && <span>Tech: {plan.preferred_tech}</span>}
                        {plan.preferred_time_slot && <span>{plan.preferred_time_slot}</span>}
                      </div>
                    </div>
                    <div className="flex gap-1">
                      {plan.status === "active" && (
                        <>
                          <Button
                            size="sm"
                            className="pointer-coarse:h-11 pointer-coarse:px-3"
                            variant="ghost"
                            onClick={() => updatePlanStatus(plan.id, "paused")}
                          >
                            <Pause className="size-4" /> Pause
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-destructive hover:bg-destructive/10 hover:text-destructive pointer-coarse:h-11 pointer-coarse:px-3"
                            onClick={() => setCancelPlanTarget(plan)}
                          >
                            <XCircle className="size-4" /> Cancel plan
                          </Button>
                        </>
                      )}
                      {plan.status === "paused" && (
                        <Button
                          size="sm"
                          className="pointer-coarse:h-11 pointer-coarse:px-3"
                          variant="ghost"
                          onClick={() => updatePlanStatus(plan.id, "active")}
                        >
                          <Play className="size-4" /> Resume
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </TabsContent>

        {/* Visits Tab */}
        <TabsContent value="visits">
          <div className="space-y-2">
            {visits.length === 0 ? (
              <Card>
                <CardContent className="py-8 text-center text-sm text-muted-foreground">
                  No service visits yet.
                </CardContent>
              </Card>
            ) : (
              visits.map((v) => (
                <div key={v.id} className="space-y-2">
                  <Card>
                    <CardContent className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                      <div className="flex min-w-0 flex-col gap-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <span className="text-sm font-medium">
                            {v.scheduled_date}
                          </span>
                          <span className="text-sm text-muted-foreground">
                            {svcName(v.service)}
                          </span>
                          <Badge className={`text-[10px] ${visitStatusColor(v.status)}`}>
                            {v.status}
                          </Badge>
                        </div>
                        <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                          {v.assigned_tech && <span>Tech: {v.assigned_tech}</span>}
                          {v.scheduled_time_slot && (
                            <span>{v.scheduled_time_slot}</span>
                          )}
                          {v.amount_charged != null && (
                            <span className={paymentColor(v.payment_status)}>
                              ${v.amount_charged} ({v.payment_status})
                            </span>
                          )}
                        </div>
                      </div>
                      {v.status === "scheduled" && (
                        <div className="flex flex-wrap items-center gap-1">
                          <Button
                            size="sm"
                            className="pointer-coarse:h-11 pointer-coarse:px-3"
                            variant="outline"
                            onClick={() => completeVisit(v.id)}
                          >
                            <CheckCircle2 className="mr-1 size-3" /> Complete
                          </Button>
                          <VisitActions
                            customerId={customer.id}
                            visit={v}
                            label={`${customer.first_name} ${customer.last_name} on ${v.scheduled_date}`}
                            onChanged={() => router.refresh()}
                          />
                        </div>
                      )}
                    </CardContent>
                  </Card>
                  {(v.status === "scheduled" || v.status === "completed") && (
                    <VisitProducts
                      customerId={customer.id}
                      visitId={v.id}
                    />
                  )}
                </div>
              ))
            )}
          </div>
        </TabsContent>

        {/* Contracts Tab */}
        <TabsContent value="contracts">
          <CustomerContracts customerId={customer.id} />
        </TabsContent>

        {/* Billing Tab */}
        <TabsContent value="billing">
          <div className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Card on File</CardTitle>
              </CardHeader>
              <CardContent>
                <CardOnFileForm
                  customerId={customer.id}
                  hasCard={customer.card_on_file}
                  cardBrand={customer.card_brand}
                  cardLast4={customer.card_last4}
                  onCardSaved={(card) => {
                    setCustomer({
                      ...customer,
                      card_on_file: true,
                      card_brand: card.brand,
                      card_last4: card.last4,
                    });
                  }}
                />
                {customer.card_on_file && customer.card_exp_month && customer.card_exp_year && (
                  <div className="mt-2 flex items-center gap-2">
                    <p className="text-xs text-muted-foreground">
                      Expires {String(customer.card_exp_month).padStart(2, "0")}/{customer.card_exp_year}
                    </p>
                    <CardExpiryBadge
                      month={customer.card_exp_month}
                      year={customer.card_exp_year}
                    />
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Payment History</CardTitle>
              </CardHeader>
              <CardContent>
                {visits.filter((v) => v.amount_charged).length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No payments recorded yet.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {visits
                      .filter((v) => v.amount_charged)
                      .map((v) => (
                        <div
                          key={v.id}
                          className="flex items-center justify-between gap-3 text-sm tabular-nums"
                        >
                          <div className="flex items-center gap-2">
                            <span>{v.scheduled_date}</span>
                            <span className="text-muted-foreground">
                              {svcName(v.service)}
                            </span>
                          </div>
                          <span className={paymentColor(v.payment_status)}>
                            ${v.amount_charged}
                          </span>
                        </div>
                      ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      <ConfirmDialog
        open={!!cancelPlanTarget}
        onOpenChange={(open) => {
          if (!open) setCancelPlanTarget(null);
        }}
        title="Cancel service plan?"
        description={
          <>
            This cancels the{" "}
            <span className="font-medium text-foreground">
              {cancelPlanTarget ? svcName(cancelPlanTarget.service) : ""}
            </span>{" "}
            plan. No more visits will be generated for it, and a cancelled plan cannot be resumed.
          </>
        }
        confirmLabel="Cancel plan"
        busyLabel="Cancelling..."
        onConfirm={async () => {
          if (!cancelPlanTarget) return;
          await updatePlanStatus(cancelPlanTarget.id, "cancelled");
          setCancelPlanTarget(null);
        }}
      />
    </div>
  );
}

function InfoRow({
  label,
  value,
}: {
  label: string;
  value: string | null;
}) {
  return (
    <div>
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="text-sm wrap-anywhere">{value || "—"}</p>
    </div>
  );
}
