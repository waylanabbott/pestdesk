"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  CheckCircle2,
  Calendar as CalIcon,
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

function formatWeekRange(start: Date) {
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  const opts: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" };
  return `${start.toLocaleDateString("en-US", opts)} – ${end.toLocaleDateString("en-US", opts)}, ${end.getFullYear()}`;
}

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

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
  const [weekStart, setWeekStart] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - d.getDay());
    d.setHours(0, 0, 0, 0);
    return d;
  });
  const [techFilter, setTechFilter] = useState("");
  const [addOpen, setAddOpen] = useState(false);
  const [newVisit, setNewVisit] = useState({
    customer_id: "",
    service_id: "",
    scheduled_date: "",
    scheduled_time_slot: "",
    assigned_tech: "",
  });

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

  async function addVisitHandler() {
    const cust = customers.find((c) => c.id === newVisit.customer_id);
    if (!cust || !newVisit.scheduled_date) return;

    const res = await fetch(`/api/customers/${cust.id}/visits`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newVisit),
    });
    if (res.ok) {
      setAddOpen(false);
      router.refresh();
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

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Schedule</h1>
        <div className="flex items-center gap-2">
          {techs.length > 0 && (
            <Select value={techFilter} onValueChange={(v) => setTechFilter(v ?? "")}>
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
          <Dialog open={addOpen} onOpenChange={setAddOpen}>
            <DialogTrigger className="inline-flex items-center justify-center gap-2 rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary/90">
              <Plus className="size-4" /> Add Visit
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Schedule Visit</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 pt-2">
                <div>
                  <Label>Customer</Label>
                  <Select
                    value={newVisit.customer_id}
                    onValueChange={(v) =>
                      v && setNewVisit({ ...newVisit, customer_id: v })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select customer..." />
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
                <div>
                  <Label>Service</Label>
                  <Select
                    value={newVisit.service_id}
                    onValueChange={(v) =>
                      v && setNewVisit({ ...newVisit, service_id: v })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select service..." />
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
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <Label>Date</Label>
                    <Input
                      type="date"
                      value={newVisit.scheduled_date}
                      onChange={(e) =>
                        setNewVisit({
                          ...newVisit,
                          scheduled_date: e.target.value,
                        })
                      }
                    />
                  </div>
                  <div>
                    <Label>Time Slot</Label>
                    <Input
                      placeholder="e.g. 8am-10am"
                      value={newVisit.scheduled_time_slot}
                      onChange={(e) =>
                        setNewVisit({
                          ...newVisit,
                          scheduled_time_slot: e.target.value,
                        })
                      }
                    />
                  </div>
                </div>
                <div>
                  <Label>Assigned Tech</Label>
                  <Input
                    value={newVisit.assigned_tech}
                    onChange={(e) =>
                      setNewVisit({
                        ...newVisit,
                        assigned_tech: e.target.value,
                      })
                    }
                  />
                </div>
                <Button
                  className="w-full"
                  onClick={addVisitHandler}
                  disabled={!newVisit.customer_id || !newVisit.scheduled_date}
                >
                  Schedule
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <div className="flex items-center justify-center gap-4">
        <Button variant="ghost" size="sm" onClick={prevWeek}>
          <ChevronLeft className="size-4" />
        </Button>
        <span className="text-sm font-medium">{formatWeekRange(weekStart)}</span>
        <Button variant="ghost" size="sm" onClick={nextWeek}>
          <ChevronRight className="size-4" />
        </Button>
      </div>

      <div className="grid gap-3 lg:grid-cols-7">
        {days.map((dateStr, i) => {
          const dayVisits = filtered.filter(
            (v) => v.scheduled_date === dateStr
          );
          const isToday =
            dateStr === new Date().toISOString().split("T")[0];

          return (
            <div key={dateStr} className="min-h-[120px]">
              <div
                className={`mb-2 text-center text-xs font-medium ${isToday ? "text-primary" : "text-muted-foreground"}`}
              >
                {DAYS[i]}
                <br />
                <span className={`text-lg ${isToday ? "font-bold" : ""}`}>
                  {new Date(dateStr + "T12:00:00").getDate()}
                </span>
              </div>
              <div className="space-y-1">
                {dayVisits.map((v) => {
                  const cust = getCustomer(v.customer);
                  return (
                    <Card
                      key={v.id}
                      className={`border-l-4 ${visitColor(v.status)} cursor-pointer`}
                      onClick={() =>
                        cust && router.push(`/customers/${cust.id}`)
                      }
                    >
                      <CardContent className="p-2">
                        <p className="truncate text-xs font-medium">
                          {cust
                            ? `${cust.first_name} ${cust.last_name}`
                            : "Unknown"}
                        </p>
                        <p className="truncate text-[10px] text-muted-foreground">
                          {getSvcName(v.service)}
                        </p>
                        {v.scheduled_time_slot && (
                          <p className="text-[10px] text-muted-foreground">
                            {v.scheduled_time_slot}
                          </p>
                        )}
                        {v.status === "scheduled" && (
                          <Button
                            size="sm"
                            variant="ghost"
                            className="mt-1 h-5 w-full text-[10px]"
                            onClick={(e) => {
                              e.stopPropagation();
                              completeVisit(v);
                            }}
                          >
                            <CheckCircle2 className="mr-1 size-3" /> Done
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
    </div>
  );
}
