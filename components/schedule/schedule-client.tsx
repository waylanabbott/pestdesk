"use client";

import { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  CheckCircle2,
  Calendar as CalIcon,
  Clock,
  MapPin,
  User,
  CalendarDays,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import { cn } from "@/lib/utils";

/* ── Interfaces (unchanged) ────────────────────────────────────────── */

interface CustomerRef {
  id: string;
  first_name: string;
  last_name: string;
  address_line1?: string;
  address_city?: string;
  phone?: string;
}

interface ServiceRef {
  name: string;
}

interface Visit {
  id: string;
  customer_id: string;
  scheduled_date: string;
  scheduled_time_slot: string | null;
  status: string;
  assigned_tech: string | null;
  customer: CustomerRef | CustomerRef[] | null;
  service: ServiceRef | ServiceRef[] | null;
}

interface SimpleCustomer {
  id: string;
  first_name: string;
  last_name: string;
}

interface SimpleService {
  id: string;
  name: string;
}

/* ── Helpers (unchanged) ───────────────────────────────────────────── */

function getCustomer(c: CustomerRef | CustomerRef[] | null): CustomerRef | null {
  if (!c) return null;
  return Array.isArray(c) ? c[0] ?? null : c;
}

function getSvcName(s: ServiceRef | ServiceRef[] | null): string {
  if (!s) return "";
  return Array.isArray(s) ? s[0]?.name ?? "" : s.name;
}

function visitColor(s: string) {
  switch (s) {
    case "completed":
      return "border-l-green-500";
    case "cancelled":
    case "no_show":
      return "border-l-red-400";
    default:
      return "border-l-blue-500";
  }
}

function visitBgColor(s: string) {
  switch (s) {
    case "completed":
      return "bg-green-50 dark:bg-green-950/20";
    case "cancelled":
    case "no_show":
      return "bg-red-50 dark:bg-red-950/20";
    default:
      return "bg-blue-50/50 dark:bg-blue-950/20";
  }
}

function statusLabel(s: string) {
  switch (s) {
    case "completed":
      return { text: "Completed", variant: "default" as const, className: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200 hover:bg-green-100" };
    case "cancelled":
      return { text: "Cancelled", variant: "default" as const, className: "bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-200 hover:bg-red-100" };
    case "no_show":
      return { text: "No Show", variant: "default" as const, className: "bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-200 hover:bg-red-100" };
    case "in_progress":
      return { text: "In Progress", variant: "default" as const, className: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200 hover:bg-yellow-100" };
    default:
      return { text: "Scheduled", variant: "default" as const, className: "bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-200 hover:bg-blue-100" };
  }
}

function formatWeekRange(start: Date) {
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  const opts: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" };
  return `${start.toLocaleDateString("en-US", opts)} – ${end.toLocaleDateString("en-US", opts)}, ${end.getFullYear()}`;
}

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

/* ── Time slot helpers ────────────────────────────────────────────── */

function generateTimeOptions(): string[] {
  const times: string[] = [];
  for (let h = 6; h <= 20; h++) {
    for (const m of [0, 30]) {
      if (h === 20 && m === 30) continue;
      const hour12 = h > 12 ? h - 12 : h === 0 ? 12 : h;
      const period = h >= 12 ? "PM" : "AM";
      const min = m === 0 ? "00" : "30";
      times.push(`${hour12}:${min} ${period}`);
    }
  }
  return times;
}

const TIME_OPTIONS = generateTimeOptions();

/* ── Example data for empty state ──────────────────────────────────── */

const EXAMPLE_VISITS = [
  {
    name: "John Smith",
    service: "General Pest Control",
    day: "Mon",
    time: "8:00 AM - 10:00 AM",
    address: "142 Oak Lane",
    status: "Scheduled",
  },
  {
    name: "Sarah Johnson",
    service: "Termite Inspection",
    day: "Tue",
    time: "10:00 AM - 12:00 PM",
    address: "89 Maple Dr",
    status: "Scheduled",
  },
  {
    name: "Mike Chen",
    service: "Rodent Treatment",
    day: "Thu",
    time: "1:00 PM - 3:00 PM",
    address: "301 Pine St",
    status: "Completed",
  },
];

/* ── Empty State Component ─────────────────────────────────────────── */

function EmptyState({ onAddVisit }: { onAddVisit: () => void }) {
  return (
    <div className="mx-auto max-w-2xl py-8">
      <div className="text-center">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10">
          <CalendarDays className="h-8 w-8 text-primary" />
        </div>
        <h2 className="text-2xl font-semibold tracking-tight">
          Your schedule is empty
        </h2>
        <p className="mt-2 text-muted-foreground">
          This is where your technicians' daily service visits will appear.
          Here's what it looks like once you get going:
        </p>
      </div>

      {/* Example preview cards */}
      <div className="mt-8 space-y-3">
        <p className="text-center text-xs font-medium uppercase tracking-wider text-muted-foreground">
          Example visits
        </p>
        <div className="grid gap-3 sm:grid-cols-3">
          {EXAMPLE_VISITS.map((ex, i) => (
            <Card
              key={i}
              className={`border-l-4 opacity-60 ${
                ex.status === "Completed"
                  ? "border-l-green-500"
                  : "border-l-blue-500"
              } border-dashed`}
            >
              <CardContent className="p-3">
                <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <CalIcon className="h-3 w-3" />
                  {ex.day}
                </div>
                <p className="mt-1 text-sm font-semibold">{ex.name}</p>
                <p className="text-xs text-muted-foreground">{ex.service}</p>
                <div className="mt-2 flex items-center gap-1 text-xs text-muted-foreground">
                  <Clock className="h-3 w-3 flex-shrink-0" />
                  {ex.time}
                </div>
                <div className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                  <MapPin className="h-3 w-3 flex-shrink-0" />
                  {ex.address}
                </div>
                <Badge
                  className={`mt-2 text-[10px] ${
                    ex.status === "Completed"
                      ? "bg-green-100 text-green-800 hover:bg-green-100"
                      : "bg-blue-100 text-blue-700 hover:bg-blue-100"
                  }`}
                >
                  {ex.status}
                </Badge>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      {/* CTA */}
      <div className="mt-8 flex flex-col items-center gap-3">
        <Button onClick={onAddVisit} size="lg" className="gap-2">
          <Plus className="h-4 w-4" />
          Add Your First Visit
        </Button>
        <p className="text-center text-xs text-muted-foreground">
          Visits are also created automatically when customers book appointments.
        </p>
      </div>
    </div>
  );
}

/* ── Main Component ────────────────────────────────────────────────── */

export function ScheduleClient({
  visits: initial,
  customers,
  services,
  companyId,
}: {
  visits: Visit[];
  customers: SimpleCustomer[];
  services: SimpleService[];
  companyId: string;
}) {
  const router = useRouter();
  const [visits, setVisits] = useState(initial);
  useEffect(() => { setVisits(initial); }, [initial]);
  const [weekStart, setWeekStart] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - d.getDay());
    d.setHours(0, 0, 0, 0);
    return d;
  });
  const [techFilter, setTechFilter] = useState("");
  const [addOpen, setAddOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [customerId, setCustomerId] = useState("");
  const [serviceId, setServiceId] = useState("");
  const [scheduledDate, setScheduledDate] = useState("");
  const [timeStart, setTimeStart] = useState("");
  const [timeEnd, setTimeEnd] = useState("");
  const [assignedTech, setAssignedTech] = useState("");

  const techs = useMemo(() => {
    const set = new Set<string>();
    visits.forEach((v) => {
      if (v.assigned_tech) set.add(v.assigned_tech);
    });
    return Array.from(set);
  }, [visits]);

  const days = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(weekStart);
      d.setDate(weekStart.getDate() + i);
      return d.toISOString().split("T")[0];
    });
  }, [weekStart]);

  const filtered = useMemo(() => {
    return visits.filter(
      (v) => !techFilter || v.assigned_tech === techFilter
    );
  }, [visits, techFilter]);

  const todayStr = new Date().toISOString().split("T")[0];
  const hasVisits = visits.length > 0;

  function prevWeek() {
    const d = new Date(weekStart);
    d.setDate(d.getDate() - 7);
    setWeekStart(d);
    router.refresh();
  }

  function nextWeek() {
    const d = new Date(weekStart);
    d.setDate(d.getDate() + 7);
    setWeekStart(d);
    router.refresh();
  }

  const selectedCustomer = customers.find((c) => c.id === customerId) ?? null;
  const selectedService = services.find((s) => s.id === serviceId) ?? null;

  async function addVisitHandler() {
    setFormError("");
    if (!customerId) {
      setFormError("Please select a customer");
      return;
    }

    setSubmitting(true);
    const finalDate = scheduledDate || new Date().toISOString().split("T")[0];
    const timeSlot =
      timeStart && timeEnd
        ? `${timeStart} - ${timeEnd}`
        : timeStart || "";

    const res = await fetch(`/api/customers/${customerId}/visits`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        customer_id: customerId,
        service_id: serviceId || null,
        scheduled_date: finalDate,
        scheduled_time_slot: timeSlot || null,
        assigned_tech: assignedTech || null,
      }),
    });
    setSubmitting(false);
    if (res.ok) {
      setAddOpen(false);
      setCustomerId("");
      setServiceId("");
      setScheduledDate("");
      setTimeStart("");
      setTimeEnd("");
      setAssignedTech("");
      router.refresh();
    } else {
      setFormError("Failed to schedule visit");
    }
  }

  async function completeVisit(v: Visit) {
    const cust = getCustomer(v.customer);
    if (!cust) return;
    await fetch(`/api/customers/${cust.id}/visits/${v.id}/complete`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    router.refresh();
  }

  /* ── Add Visit Dialog (shared between empty state and toolbar) ─── */

  const addVisitDialog = (
    <Dialog open={addOpen} onOpenChange={setAddOpen}>
      <DialogTrigger className="inline-flex items-center justify-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary/90">
        <Plus className="h-4 w-4" />
        Add Visit
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Schedule a Visit</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 pt-2">
          {formError && (
            <p className="text-sm text-red-600">{formError}</p>
          )}

          {/* Customer */}
          <div>
            <Label>Customer *</Label>
            <Select
              value={customerId || undefined}
              onValueChange={(v) => v && setCustomerId(v)}
            >
              <SelectTrigger className="w-full">
                <span
                  className={cn(
                    "flex flex-1 truncate text-left",
                    !selectedCustomer && "text-muted-foreground"
                  )}
                >
                  {selectedCustomer
                    ? `${selectedCustomer.first_name} ${selectedCustomer.last_name}`
                    : "Select customer..."}
                </span>
              </SelectTrigger>
              <SelectContent>
                {customers.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.first_name} {c.last_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Service */}
          <div>
            <Label>Service</Label>
            <Select
              value={serviceId || undefined}
              onValueChange={(v) => v && setServiceId(v)}
            >
              <SelectTrigger className="w-full">
                <span
                  className={cn(
                    "flex flex-1 truncate text-left",
                    !selectedService && "text-muted-foreground"
                  )}
                >
                  {selectedService ? selectedService.name : "Select service..."}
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

          {/* Date */}
          <div>
            <Label>Date *</Label>
            <Input
              type="date"
              value={scheduledDate}
              onChange={(e) => setScheduledDate(e.target.value)}
              className={cn(!scheduledDate && "text-muted-foreground")}
              placeholder="Select a date..."
            />
          </div>

          {/* Time Slot — start / end dropdowns */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label>Start Time</Label>
              <Select
                value={timeStart || undefined}
                onValueChange={(v) => v && setTimeStart(v)}
              >
                <SelectTrigger className="w-full">
                  <span
                    className={cn(
                      "flex flex-1 truncate text-left",
                      !timeStart && "text-muted-foreground"
                    )}
                  >
                    {timeStart || "Start time..."}
                  </span>
                </SelectTrigger>
                <SelectContent>
                  {TIME_OPTIONS.map((t) => (
                    <SelectItem key={t} value={t}>
                      {t}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>End Time</Label>
              <Select
                value={timeEnd || undefined}
                onValueChange={(v) => v && setTimeEnd(v)}
              >
                <SelectTrigger className="w-full">
                  <span
                    className={cn(
                      "flex flex-1 truncate text-left",
                      !timeEnd && "text-muted-foreground"
                    )}
                  >
                    {timeEnd || "End time..."}
                  </span>
                </SelectTrigger>
                <SelectContent>
                  {TIME_OPTIONS.map((t) => (
                    <SelectItem key={t} value={t}>
                      {t}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Assigned Tech */}
          <div>
            <Label>Assigned Tech</Label>
            <Input
              placeholder="Technician name"
              value={assignedTech}
              onChange={(e) => setAssignedTech(e.target.value)}
            />
          </div>

          <Button
            className="w-full"
            onClick={addVisitHandler}
            disabled={submitting}
          >
            {submitting ? "Scheduling..." : "Schedule Visit"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );

  return (
    <div className="space-y-6">
      {/* ── Header ──────────────────────────────────────────────────── */}
      <div>
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Schedule</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Track and manage your technicians' daily service visits. Visits
              are created automatically when appointments are booked, or add
              them manually.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {techs.length > 0 && (
              <Select
                value={techFilter}
                onValueChange={(v) => setTechFilter(v ?? "")}
              >
                <SelectTrigger className="w-40">
                  <SelectValue placeholder="All techs" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">All techs</SelectItem>
                  {techs.map((t) => (
                    <SelectItem key={t} value={t}>
                      {t}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            {addVisitDialog}
          </div>
        </div>
      </div>

      {/* ── Week Navigation ─────────────────────────────────────────── */}
      <div className="flex items-center justify-center gap-3">
        <Button
          variant="outline"
          size="icon"
          className="h-8 w-8"
          onClick={prevWeek}
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <div className="flex items-center gap-2">
          <CalIcon className="h-4 w-4 text-muted-foreground" />
          <span className="text-sm font-semibold">
            {formatWeekRange(weekStart)}
          </span>
        </div>
        <Button
          variant="outline"
          size="icon"
          className="h-8 w-8"
          onClick={nextWeek}
        >
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>

      {/* ── Empty State or Calendar Grid ────────────────────────────── */}
      {!hasVisits ? (
        <EmptyState onAddVisit={() => setAddOpen(true)} />
      ) : (
        <div className="grid gap-2 lg:grid-cols-7">
          {days.map((dateStr, i) => {
            const dayVisits = filtered.filter(
              (v) => v.scheduled_date === dateStr
            );
            const isToday = dateStr === todayStr;
            const dateObj = new Date(dateStr + "T12:00:00");
            const dayNum = dateObj.getDate();
            const monthName = MONTHS[dateObj.getMonth()];

            return (
              <div
                key={dateStr}
                className={`min-h-[160px] rounded-lg border p-2 transition-colors ${
                  isToday
                    ? "border-primary/40 bg-primary/[0.03] ring-1 ring-primary/20"
                    : "border-border bg-card"
                }`}
              >
                {/* Day header */}
                <div className="mb-3 text-center">
                  <p
                    className={`text-[11px] font-medium uppercase tracking-wider ${
                      isToday ? "text-primary" : "text-muted-foreground"
                    }`}
                  >
                    {DAYS[i]}
                  </p>
                  <p
                    className={`mt-0.5 inline-flex h-8 w-8 items-center justify-center rounded-full text-base font-semibold ${
                      isToday
                        ? "bg-primary text-primary-foreground"
                        : "text-foreground"
                    }`}
                  >
                    {dayNum}
                  </p>
                  {/* Show month label on the 1st of month for context */}
                  {dayNum === 1 && (
                    <p className="text-[10px] text-muted-foreground">
                      {monthName}
                    </p>
                  )}
                </div>

                {/* Visit cards */}
                <div className="space-y-2">
                  {dayVisits.length === 0 && (
                    <p className="py-4 text-center text-[11px] text-muted-foreground/50">
                      No visits
                    </p>
                  )}
                  {dayVisits.map((v) => {
                    const cust = getCustomer(v.customer);
                    const svcName = getSvcName(v.service);
                    const status = statusLabel(v.status);
                    const address = cust?.address_line1
                      ? cust.address_city
                        ? `${cust.address_line1}, ${cust.address_city}`
                        : cust.address_line1
                      : null;

                    return (
                      <Card
                        key={v.id}
                        className={`border-l-4 ${visitColor(v.status)} ${visitBgColor(v.status)} cursor-pointer transition-shadow hover:shadow-md`}
                        onClick={() =>
                          cust && router.push(`/customers/${cust.id}`)
                        }
                      >
                        <CardContent className="p-2.5">
                          {/* Time slot - prominent */}
                          {v.scheduled_time_slot && (
                            <div className="mb-1.5 flex items-center gap-1 text-[11px] font-semibold text-foreground">
                              <Clock className="h-3 w-3 flex-shrink-0 text-muted-foreground" />
                              {v.scheduled_time_slot}
                            </div>
                          )}

                          {/* Customer name */}
                          <p className="truncate text-sm font-medium leading-tight">
                            {cust
                              ? `${cust.first_name} ${cust.last_name}`
                              : "Unknown"}
                          </p>

                          {/* Service */}
                          {svcName && (
                            <p className="mt-0.5 truncate text-xs text-muted-foreground">
                              {svcName}
                            </p>
                          )}

                          {/* Address */}
                          {address && (
                            <div className="mt-1 flex items-start gap-1 text-[11px] text-muted-foreground">
                              <MapPin className="mt-px h-3 w-3 flex-shrink-0" />
                              <span className="truncate">{address}</span>
                            </div>
                          )}

                          {/* Tech + Status row */}
                          <div className="mt-2 flex items-center justify-between gap-1">
                            <div className="flex items-center gap-1.5 min-w-0">
                              {v.assigned_tech && (
                                <span className="flex items-center gap-1 truncate text-[10px] text-muted-foreground">
                                  <User className="h-2.5 w-2.5 flex-shrink-0" />
                                  {v.assigned_tech}
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-1">
                              {(v as Visit & { service_plan_id?: string }).service_plan_id && (
                                <Badge className="h-5 shrink-0 px-1.5 text-[10px] font-medium leading-none bg-purple-100 text-purple-700 hover:bg-purple-100">
                                  Recurring
                                </Badge>
                              )}
                              <Badge
                                className={`h-5 shrink-0 px-1.5 text-[10px] font-medium leading-none ${status.className}`}
                              >
                                {status.text}
                              </Badge>
                            </div>
                          </div>

                          {/* Complete button */}
                          {v.status === "scheduled" && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="mt-2 h-7 w-full gap-1 text-xs text-green-700 hover:bg-green-50 hover:text-green-800 dark:text-green-400 dark:hover:bg-green-950/40"
                              onClick={(e) => {
                                e.stopPropagation();
                                completeVisit(v);
                              }}
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Mark Complete
                            </Button>
                          )}
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
