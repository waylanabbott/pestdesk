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
  Repeat,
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
import { VisitActions, TIME_OPTIONS } from "@/components/visits/visit-actions";

/* ── Interfaces ───────────────────────────────────────────────────── */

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
  service_plan_id?: string | null;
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

interface SimpleTech {
  id: string;
  name: string;
  color: string;
}

type ViewMode = "week" | "month" | "year";

/* ── Helpers ──────────────────────────────────────────────────────── */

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
    case "completed": return "border-l-green-500";
    case "cancelled": case "no_show": return "border-l-red-400";
    default: return "border-l-blue-500";
  }
}

function visitBgColor(s: string) {
  switch (s) {
    case "completed": return "bg-green-50 dark:bg-green-950/20";
    case "cancelled": case "no_show": return "bg-red-50 dark:bg-red-950/20";
    default: return "bg-blue-50/50 dark:bg-blue-950/20";
  }
}

function statusLabel(s: string) {
  switch (s) {
    case "completed":
      return { text: "Completed", className: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200 hover:bg-green-100" };
    case "cancelled":
      return { text: "Cancelled", className: "bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-200 hover:bg-red-100" };
    case "no_show":
      return { text: "No Show", className: "bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-200 hover:bg-red-100" };
    case "in_progress":
      return { text: "In Progress", className: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200 hover:bg-yellow-100" };
    default:
      return { text: "Scheduled", className: "bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-200 hover:bg-blue-100" };
  }
}

function formatWeekRange(start: Date) {
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  const opts: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" };
  return `${start.toLocaleDateString("en-US", opts)} – ${end.toLocaleDateString("en-US", opts)}, ${end.getFullYear()}`;
}

function toDateStr(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const MONTHS_SHORT = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

/* ── Time slot helpers ────────────────────────────────────────────── */

/* ── Example data for empty state ─────────────────────────────────── */

const EXAMPLE_VISITS = [
  { name: "John Smith", service: "General Pest Control", day: "Mon", time: "8:00 AM - 10:00 AM", address: "142 Oak Lane", status: "Scheduled" },
  { name: "Sarah Johnson", service: "Termite Inspection", day: "Tue", time: "10:00 AM - 12:00 PM", address: "89 Maple Dr", status: "Scheduled" },
  { name: "Mike Chen", service: "Rodent Treatment", day: "Thu", time: "1:00 PM - 3:00 PM", address: "301 Pine St", status: "Completed" },
];

/* ── Empty State Component ────────────────────────────────────────── */

function EmptyState({ onAddVisit }: { onAddVisit: () => void }) {
  return (
    <div className="mx-auto max-w-2xl py-8">
      <div className="text-center">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10">
          <CalendarDays className="h-8 w-8 text-primary" />
        </div>
        <h2 className="text-2xl font-semibold tracking-tight">Your schedule is empty</h2>
        <p className="mt-2 text-muted-foreground">
          This is where your technicians&apos; daily service visits will appear. Here&apos;s what it looks like once you get going:
        </p>
      </div>
      <div className="mt-8 space-y-3">
        <p className="text-center text-xs font-medium uppercase tracking-wider text-muted-foreground">Example visits</p>
        <div className="grid gap-3 sm:grid-cols-3">
          {EXAMPLE_VISITS.map((ex, i) => (
            <Card key={i} className={`border-l-4 opacity-60 ${ex.status === "Completed" ? "border-l-green-500" : "border-l-blue-500"} border-dashed`}>
              <CardContent className="p-3">
                <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <CalIcon className="h-3 w-3" />{ex.day}
                </div>
                <p className="mt-1 text-sm font-semibold">{ex.name}</p>
                <p className="text-xs text-muted-foreground">{ex.service}</p>
                <div className="mt-2 flex items-center gap-1 text-xs text-muted-foreground">
                  <Clock className="h-3 w-3 flex-shrink-0" />{ex.time}
                </div>
                <div className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                  <MapPin className="h-3 w-3 flex-shrink-0" />{ex.address}
                </div>
                <Badge className={`mt-2 text-[10px] ${ex.status === "Completed" ? "bg-green-100 text-green-800 hover:bg-green-100" : "bg-blue-100 text-blue-700 hover:bg-blue-100"}`}>
                  {ex.status}
                </Badge>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
      <div className="mt-8 flex flex-col items-center gap-3">
        <Button onClick={onAddVisit} size="lg" className="gap-2">
          <Plus className="h-4 w-4" />Add Your First Visit
        </Button>
        <p className="text-center text-xs text-muted-foreground">Visits are also created automatically when customers book appointments.</p>
      </div>
    </div>
  );
}

/* ── Visit Card (shared between views) ────────────────────────────── */

function VisitCard({ v, compact, onClick, onComplete, onChanged }: {
  v: Visit;
  compact?: boolean;
  onClick: () => void;
  onComplete: () => void;
  onChanged: () => void;
}) {
  const cust = getCustomer(v.customer);
  const svcName = getSvcName(v.service);
  const status = statusLabel(v.status);
  const address = cust?.address_line1
    ? cust.address_city ? `${cust.address_line1}, ${cust.address_city}` : cust.address_line1
    : null;

  if (compact) {
    return (
      <div
        className={`cursor-pointer rounded px-1.5 py-1 text-[11px] leading-tight border-l-2 ${visitColor(v.status)} ${visitBgColor(v.status)} hover:opacity-80 truncate`}
        onClick={onClick}
        title={`${cust ? `${cust.first_name} ${cust.last_name}` : "Unknown"} — ${svcName || "Service"}`}
      >
        <span className="font-medium">
          {cust ? `${cust.first_name} ${cust.last_name.charAt(0)}.` : "?"}
        </span>
        {v.scheduled_time_slot && (
          <span className="ml-1 text-muted-foreground">{v.scheduled_time_slot.split(" - ")[0]}</span>
        )}
      </div>
    );
  }

  return (
    <Card
      className={`border-l-4 ${visitColor(v.status)} ${visitBgColor(v.status)} cursor-pointer transition-shadow hover:shadow-md`}
      onClick={onClick}
    >
      <CardContent className="p-2.5">
        {v.scheduled_time_slot && (
          <div className="mb-1.5 flex items-center gap-1 text-[11px] font-semibold text-foreground">
            <Clock className="h-3 w-3 flex-shrink-0 text-muted-foreground" />
            {v.scheduled_time_slot}
          </div>
        )}
        <p className="truncate text-sm font-medium leading-tight">
          {cust ? `${cust.first_name} ${cust.last_name}` : "Unknown"}
        </p>
        {svcName && <p className="mt-0.5 truncate text-xs text-muted-foreground">{svcName}</p>}
        {address && (
          <div className="mt-1 flex items-start gap-1 text-[11px] text-muted-foreground">
            <MapPin className="mt-px h-3 w-3 flex-shrink-0" />
            <span className="truncate">{address}</span>
          </div>
        )}
        <div className="mt-2 flex flex-wrap items-center justify-between gap-1">
          <div className="flex items-center gap-1.5 min-w-0">
            {v.assigned_tech && (
              <span className="flex items-center gap-1 truncate text-[10px] text-muted-foreground">
                <User className="h-2.5 w-2.5 flex-shrink-0" />{v.assigned_tech}
              </span>
            )}
          </div>
          <div className="ml-auto flex flex-wrap items-center justify-end gap-1">
            {v.service_plan_id && (
              <Badge className="h-5 shrink-0 px-1.5 text-[10px] font-medium leading-none bg-purple-100 text-purple-700 hover:bg-purple-100">
                <Repeat className="mr-0.5 h-2.5 w-2.5" />Recurring
              </Badge>
            )}
            <Badge className={`h-5 shrink-0 px-1.5 text-[10px] font-medium leading-none ${status.className}`}>
              {status.text}
            </Badge>
          </div>
        </div>
        {v.status === "scheduled" && (
          <Button
            size="sm"
            variant="outline"
            className="mt-2 h-7 w-full gap-1 text-xs pointer-coarse:h-11 text-green-700 hover:bg-green-50 hover:text-green-800 dark:text-green-400 dark:hover:bg-green-950/40"
            onClick={(e) => { e.stopPropagation(); onComplete(); }}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />Mark Complete
          </Button>
        )}
        {v.status === "scheduled" && cust && (
          <VisitActions
            className="mt-1.5"
            customerId={cust.id}
            visit={v}
            label={`${cust.first_name} ${cust.last_name} on ${v.scheduled_date}`}
            onChanged={onChanged}
          />
        )}
      </CardContent>
    </Card>
  );
}

/* ── Calendar grid helpers ────────────────────────────────────────── */

function getMonthGrid(year: number, month: number): (string | null)[][] {
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const weeks: (string | null)[][] = [];
  let week: (string | null)[] = new Array(firstDay).fill(null);

  for (let d = 1; d <= daysInMonth; d++) {
    week.push(toDateStr(new Date(year, month, d)));
    if (week.length === 7) {
      weeks.push(week);
      week = [];
    }
  }
  if (week.length > 0) {
    while (week.length < 7) week.push(null);
    weeks.push(week);
  }
  return weeks;
}

/* ── Main Component ───────────────────────────────────────────────── */

export function ScheduleClient({
  visits: initial,
  customers,
  services,
  technicians,
  companyId,
}: {
  visits: Visit[];
  customers: SimpleCustomer[];
  services: SimpleService[];
  technicians: SimpleTech[];
  companyId: string;
}) {
  const router = useRouter();
  const [visits, setVisits] = useState(initial);
  useEffect(() => { setVisits(initial); }, [initial]);

  const [view, setView] = useState<ViewMode>("week");
  const [weekStart, setWeekStart] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - d.getDay());
    d.setHours(0, 0, 0, 0);
    return d;
  });
  const [monthDate, setMonthDate] = useState(() => new Date());
  const [yearDate, setYearDate] = useState(() => new Date().getFullYear());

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
  const [generating, setGenerating] = useState(false);
  const [generateMessage, setGenerateMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const techNames = useMemo(() => {
    const set = new Set<string>();
    visits.forEach((v) => { if (v.assigned_tech) set.add(v.assigned_tech); });
    technicians.forEach((t) => set.add(t.name));
    return Array.from(set).sort();
  }, [visits, technicians]);

  const days = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(weekStart);
      d.setDate(weekStart.getDate() + i);
      return toDateStr(d);
    });
  }, [weekStart]);

  const filtered = useMemo(() => {
    return visits.filter((v) => !techFilter || v.assigned_tech === techFilter);
  }, [visits, techFilter]);

  const visitsByDate = useMemo(() => {
    const map: Record<string, Visit[]> = {};
    filtered.forEach((v) => {
      (map[v.scheduled_date] ??= []).push(v);
    });
    return map;
  }, [filtered]);

  const todayStr = toDateStr(new Date());
  const hasVisits = visits.length > 0;

  /* ── Navigation ──────────────────────────────────────────────────── */

  function prevPeriod() {
    if (view === "week") {
      const d = new Date(weekStart);
      d.setDate(d.getDate() - 7);
      setWeekStart(d);
    } else if (view === "month") {
      setMonthDate((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
    } else {
      setYearDate((y) => y - 1);
    }
    router.refresh();
  }

  function nextPeriod() {
    if (view === "week") {
      const d = new Date(weekStart);
      d.setDate(d.getDate() + 7);
      setWeekStart(d);
    } else if (view === "month") {
      setMonthDate((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
    } else {
      setYearDate((y) => y + 1);
    }
    router.refresh();
  }

  function goToToday() {
    const now = new Date();
    const ws = new Date(now);
    ws.setDate(now.getDate() - now.getDay());
    ws.setHours(0, 0, 0, 0);
    setWeekStart(ws);
    setMonthDate(new Date());
    setYearDate(now.getFullYear());
    router.refresh();
  }

  function periodLabel(): string {
    if (view === "week") return formatWeekRange(weekStart);
    if (view === "month") return `${MONTHS[monthDate.getMonth()]} ${monthDate.getFullYear()}`;
    return `${yearDate}`;
  }

  /* ── Derived form state ──────────────────────────────────────────── */

  const selectedCustomer = customers.find((c) => c.id === customerId) ?? null;
  const selectedService = services.find((s) => s.id === serviceId) ?? null;
  const selectedTech = techNames.find((t) => t === assignedTech) ?? null;

  async function addVisitHandler() {
    setFormError("");
    if (!customerId) { setFormError("Please select a customer"); return; }

    setSubmitting(true);
    const finalDate = scheduledDate || todayStr;
    const timeSlot = timeStart && timeEnd ? `${timeStart} - ${timeEnd}` : timeStart || "";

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
      setCustomerId(""); setServiceId(""); setScheduledDate("");
      setTimeStart(""); setTimeEnd(""); setAssignedTech("");
      router.refresh();
    } else {
      setFormError("Failed to schedule visit");
    }
  }

  async function generateVisits() {
    setGenerating(true);
    setGenerateMessage(null);
    try {
      const res = await fetch("/api/schedule/generate", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setGenerateMessage({ ok: false, text: data.error ?? "Could not generate visits. Please try again." });
      } else if (data.generated === 0) {
        setGenerateMessage({ ok: true, text: "Recurring visits are already up to date." });
      } else {
        setGenerateMessage({ ok: true, text: `Added ${data.generated} recurring visit${data.generated === 1 ? "" : "s"}.` });
      }
      router.refresh();
    } catch {
      setGenerateMessage({ ok: false, text: "Could not generate visits. Please try again." });
    } finally {
      setGenerating(false);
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

  /* ── Add Visit Dialog ────────────────────────────────────────────── */

  const addVisitDialog = (
    <Dialog open={addOpen} onOpenChange={setAddOpen}>
      <DialogTrigger className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-sm font-medium whitespace-nowrap text-primary-foreground hover:bg-primary/90 pointer-coarse:min-h-11">
        <Plus className="h-4 w-4" />Add Visit
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Schedule a Visit</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 pt-2">
          {formError && <p className="text-sm text-red-600">{formError}</p>}

          <div>
            <Label>Customer *</Label>
            <Select value={customerId || undefined} onValueChange={(v) => v && setCustomerId(v)}>
              <SelectTrigger className="w-full">
                <span className={cn("flex flex-1 truncate text-left", !selectedCustomer && "text-muted-foreground")}>
                  {selectedCustomer ? `${selectedCustomer.first_name} ${selectedCustomer.last_name}` : "Select customer..."}
                </span>
              </SelectTrigger>
              <SelectContent>
                {customers.map((c) => (
                  <SelectItem key={c.id} value={c.id}>{c.first_name} {c.last_name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label>Service</Label>
            <Select value={serviceId || undefined} onValueChange={(v) => v && setServiceId(v)}>
              <SelectTrigger className="w-full">
                <span className={cn("flex flex-1 truncate text-left", !selectedService && "text-muted-foreground")}>
                  {selectedService ? selectedService.name : "Select service..."}
                </span>
              </SelectTrigger>
              <SelectContent>
                {services.map((s) => (
                  <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label>Date</Label>
            <Input
              type="date"
              value={scheduledDate}
              onChange={(e) => setScheduledDate(e.target.value)}
              className={cn(!scheduledDate && "text-muted-foreground")}
            />
            {!scheduledDate && <p className="mt-1 text-xs text-muted-foreground">Defaults to today if not selected</p>}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label>Start Time</Label>
              <Select value={timeStart || undefined} onValueChange={(v) => v && setTimeStart(v)}>
                <SelectTrigger className="w-full">
                  <span className={cn("flex flex-1 truncate text-left", !timeStart && "text-muted-foreground")}>
                    {timeStart || "Start time..."}
                  </span>
                </SelectTrigger>
                <SelectContent>
                  {TIME_OPTIONS.map((t) => (<SelectItem key={t} value={t}>{t}</SelectItem>))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>End Time</Label>
              <Select value={timeEnd || undefined} onValueChange={(v) => v && setTimeEnd(v)}>
                <SelectTrigger className="w-full">
                  <span className={cn("flex flex-1 truncate text-left", !timeEnd && "text-muted-foreground")}>
                    {timeEnd || "End time..."}
                  </span>
                </SelectTrigger>
                <SelectContent>
                  {TIME_OPTIONS.map((t) => (<SelectItem key={t} value={t}>{t}</SelectItem>))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div>
            <Label>Assigned Technician</Label>
            {techNames.length > 0 ? (
              <Select value={assignedTech || undefined} onValueChange={(v) => v && setAssignedTech(v)}>
                <SelectTrigger className="w-full">
                  <span className={cn("flex flex-1 truncate text-left", !selectedTech && "text-muted-foreground")}>
                    {selectedTech || "Select technician..."}
                  </span>
                </SelectTrigger>
                <SelectContent>
                  {techNames.map((t) => (<SelectItem key={t} value={t}>{t}</SelectItem>))}
                </SelectContent>
              </Select>
            ) : (
              <Input
                placeholder="Technician name"
                value={assignedTech}
                onChange={(e) => setAssignedTech(e.target.value)}
              />
            )}
            {techNames.length === 0 && (
              <p className="mt-1 text-xs text-muted-foreground">
                Add technicians in Setup &gt; Services &amp; Pricing to use a dropdown
              </p>
            )}
          </div>

          <Button className="w-full" onClick={addVisitHandler} disabled={submitting}>
            {submitting ? "Scheduling..." : "Schedule Visit"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );

  /* ── Week View ───────────────────────────────────────────────────── */

  function WeekView() {
    return (
      <div className="grid gap-2 lg:grid-cols-7">
        {days.map((dateStr, i) => {
          const dayVisits = visitsByDate[dateStr] ?? [];
          const isToday = dateStr === todayStr;
          const dateObj = new Date(dateStr + "T12:00:00");
          const dayNum = dateObj.getDate();

          return (
            <div
              key={dateStr}
              className={`min-h-[160px] rounded-lg border p-2 transition-colors ${
                isToday ? "border-primary/40 bg-primary/[0.03] ring-1 ring-primary/20" : "border-border bg-card"
              }`}
            >
              <div className="mb-3 text-center">
                <p className={`text-[11px] font-medium uppercase tracking-wider ${isToday ? "text-primary" : "text-muted-foreground"}`}>
                  {DAY_LABELS[i]}
                </p>
                <p className={`mt-0.5 inline-flex h-8 w-8 items-center justify-center rounded-full text-base font-semibold ${
                  isToday ? "bg-primary text-primary-foreground" : "text-foreground"
                }`}>
                  {dayNum}
                </p>
                {dayNum === 1 && <p className="text-[10px] text-muted-foreground">{MONTHS[dateObj.getMonth()]}</p>}
              </div>
              <div className="space-y-2">
                {dayVisits.length === 0 && (
                  <p className="py-4 text-center text-[11px] text-muted-foreground/50">No visits</p>
                )}
                {dayVisits.map((v) => (
                  <VisitCard
                    key={v.id}
                    v={v}
                    onClick={() => { const c = getCustomer(v.customer); c && router.push(`/customers/${c.id}`); }}
                    onComplete={() => completeVisit(v)}
                    onChanged={() => router.refresh()}
                  />
                ))}
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  /* ── Month View ──────────────────────────────────────────────────── */

  function MonthView() {
    const weeks = getMonthGrid(monthDate.getFullYear(), monthDate.getMonth());
    return (
      <div>
        <div className="grid grid-cols-7 border-b">
          {DAY_LABELS.map((d) => (
            <div key={d} className="py-2 text-center text-xs font-medium text-muted-foreground">{d}</div>
          ))}
        </div>
        {weeks.map((week, wi) => (
          <div key={wi} className="grid grid-cols-7 border-b last:border-b-0">
            {week.map((dateStr, di) => {
              if (!dateStr) return <div key={di} className="min-h-[100px] border-r last:border-r-0 bg-muted/20" />;
              const dayVisits = visitsByDate[dateStr] ?? [];
              const isToday = dateStr === todayStr;
              const dayNum = new Date(dateStr + "T12:00:00").getDate();
              return (
                <div
                  key={di}
                  className={cn(
                    "min-h-[100px] border-r last:border-r-0 p-1.5",
                    isToday && "bg-primary/[0.03]"
                  )}
                >
                  <p className={cn(
                    "mb-1 inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium",
                    isToday ? "bg-primary text-primary-foreground" : "text-foreground"
                  )}>
                    {dayNum}
                  </p>
                  <div className="space-y-0.5">
                    {dayVisits.slice(0, 3).map((v) => (
                      <VisitCard
                        key={v.id}
                        v={v}
                        compact
                        onClick={() => { const c = getCustomer(v.customer); c && router.push(`/customers/${c.id}`); }}
                        onComplete={() => completeVisit(v)}
                    onChanged={() => router.refresh()}
                      />
                    ))}
                    {dayVisits.length > 3 && (
                      <p className="text-[10px] text-muted-foreground pl-1">+{dayVisits.length - 3} more</p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    );
  }

  /* ── Year View ───────────────────────────────────────────────────── */

  function YearView() {
    return (
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {Array.from({ length: 12 }, (_, monthIdx) => {
          const weeks = getMonthGrid(yearDate, monthIdx);
          const monthVisits = filtered.filter((v) => {
            const d = new Date(v.scheduled_date + "T12:00:00");
            return d.getFullYear() === yearDate && d.getMonth() === monthIdx;
          });
          const scheduledCount = monthVisits.filter((v) => v.status === "scheduled").length;
          const completedCount = monthVisits.filter((v) => v.status === "completed").length;
          const recurringCount = monthVisits.filter((v) => v.service_plan_id).length;

          return (
            <Card
              key={monthIdx}
              className={cn("cursor-pointer hover:shadow-md transition-shadow", monthDate.getMonth() === monthIdx && monthDate.getFullYear() === yearDate && "ring-1 ring-primary/30")}
              onClick={() => { setMonthDate(new Date(yearDate, monthIdx, 1)); setView("month"); }}
            >
              <CardContent className="p-3">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-sm font-semibold">{MONTHS_SHORT[monthIdx]}</h3>
                  {monthVisits.length > 0 && (
                    <Badge variant="secondary" className="text-[10px] h-5 px-1.5">
                      {monthVisits.length} visit{monthVisits.length !== 1 ? "s" : ""}
                    </Badge>
                  )}
                </div>
                <div className="grid grid-cols-7 gap-px text-[9px]">
                  {DAY_LABELS.map((d) => (
                    <div key={d} className="text-center text-muted-foreground/60 font-medium pb-0.5">{d.charAt(0)}</div>
                  ))}
                  {weeks.flat().map((dateStr, i) => {
                    if (!dateStr) return <div key={i} />;
                    const count = (visitsByDate[dateStr] ?? []).length;
                    const isToday = dateStr === todayStr;
                    const dayNum = new Date(dateStr + "T12:00:00").getDate();
                    return (
                      <div
                        key={i}
                        className={cn(
                          "aspect-square flex items-center justify-center rounded-sm text-[10px]",
                          isToday && "bg-primary text-primary-foreground font-bold",
                          count > 0 && !isToday && "bg-blue-100 dark:bg-blue-900/30 font-medium",
                        )}
                        title={count > 0 ? `${count} visit${count !== 1 ? "s" : ""} on ${dateStr}` : undefined}
                      >
                        {dayNum}
                      </div>
                    );
                  })}
                </div>
                {monthVisits.length > 0 && (
                  <div className="mt-2 flex gap-3 text-[10px] text-muted-foreground">
                    {scheduledCount > 0 && <span className="flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-blue-500" />{scheduledCount} sched</span>}
                    {completedCount > 0 && <span className="flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-green-500" />{completedCount} done</span>}
                    {recurringCount > 0 && <span className="flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-purple-500" />{recurringCount} recurring</span>}
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    );
  }

  /* ── Render ──────────────────────────────────────────────────────── */

  return (
    <div className="space-y-4">
      {/* Header */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 flex-1 basis-40">
            <h1 className="text-2xl font-semibold tracking-tight">Schedule</h1>
            <p className="text-sm text-muted-foreground">
              Track and manage your technicians&apos; service visits
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {techNames.length > 0 && (
              <Select value={techFilter} onValueChange={(v) => setTechFilter(v ?? "")}>
                <SelectTrigger className="w-40">
                  <SelectValue placeholder="All techs" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">All techs</SelectItem>
                  {techNames.map((t) => (<SelectItem key={t} value={t}>{t}</SelectItem>))}
                </SelectContent>
              </Select>
            )}
            <Button
              variant="outline"
              className="pointer-coarse:h-11"
              onClick={generateVisits}
              disabled={generating}
              title="Create the next 8 weeks of visits from active recurring plans"
            >
              <Repeat className="h-4 w-4" />
              {generating ? "Generating..." : "Generate visits"}
            </Button>
            {addVisitDialog}
          </div>
        </div>
        {generateMessage && (
          <p
            role={generateMessage.ok ? "status" : "alert"}
            className={cn(
              "mt-3 rounded-lg px-3 py-2 text-sm",
              generateMessage.ok ? "bg-muted text-foreground" : "bg-destructive/10 text-destructive"
            )}
          >
            {generateMessage.text}
          </p>
        )}
      </div>

      {/* Navigation + View Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <Button variant="outline" size="icon" className="h-8 w-8" onClick={prevPeriod}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="icon" className="h-8 w-8" onClick={nextPeriod}>
            <ChevronRight className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="sm" className="ml-1 text-xs" onClick={goToToday}>
            Today
          </Button>
        </div>

        <div className="flex items-center gap-2">
          <CalIcon className="h-4 w-4 text-muted-foreground" />
          <span className="text-sm font-semibold">{periodLabel()}</span>
        </div>

        <div className="flex rounded-lg border p-0.5">
          {(["week", "month", "year"] as const).map((m) => (
            <button
              key={m}
              className={cn(
                "rounded-md px-3 py-1 text-xs font-medium transition-colors pointer-coarse:min-h-11 pointer-coarse:px-4",
                view === m ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
              )}
              onClick={() => setView(m)}
            >
              {m.charAt(0).toUpperCase() + m.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {/* Content */}
      {!hasVisits ? (
        <EmptyState onAddVisit={() => setAddOpen(true)} />
      ) : view === "week" ? (
        <WeekView />
      ) : view === "month" ? (
        <MonthView />
      ) : (
        <YearView />
      )}
    </div>
  );
}
