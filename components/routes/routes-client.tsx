"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Plus,
  GripVertical,
  MapPin,
  CheckCircle2,
  Sparkles,
  Truck,
  CalendarDays,
  User,
  Hash,
  ArrowRight,
  Route as RouteIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
  useSortable,
  arrayMove,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

interface Route {
  id: string;
  name: string;
  assigned_tech: string | null;
  route_date: string;
  status: string;
  stop_order: string[] | null;
}

interface CustomerInfo {
  id: string;
  first_name: string;
  last_name: string;
  address_line1: string;
  address_city: string;
  address_state: string;
  address_zip: string;
  lat: number | null;
  lng: number | null;
}

interface VisitInfo {
  id: string;
  customer_id: string;
  scheduled_date: string;
  service: { name: string } | { name: string }[] | null;
}

function statusLabel(s: string) {
  if (s === "active") return "In Progress";
  if (s === "completed") return "Completed";
  if (s === "draft") return "Draft";
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function statusColor(s: string) {
  if (s === "active")
    return "bg-blue-50 text-blue-700 border-blue-200";
  if (s === "completed")
    return "bg-emerald-50 text-emerald-700 border-emerald-200";
  if (s === "draft")
    return "bg-amber-50 text-amber-700 border-amber-200";
  return "bg-gray-50 text-gray-600 border-gray-200";
}

function formatRouteDate(dateStr: string) {
  try {
    const [year, month, day] = dateStr.split("-").map(Number);
    const date = new Date(year, month - 1, day);
    return date.toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
    });
  } catch {
    return dateStr;
  }
}

/* ---------- Sortable stop card ---------- */

function SortableStop({
  id,
  customer,
  index,
}: {
  id: string;
  customer: CustomerInfo | undefined;
  index: number;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
  } = useSortable({ id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="group flex items-center gap-3 rounded-xl border bg-background p-3.5 shadow-sm transition-shadow hover:shadow-md"
    >
      <button
        {...attributes}
        {...listeners}
        className="cursor-grab opacity-40 transition-opacity group-hover:opacity-100"
      >
        <GripVertical className="size-4 text-muted-foreground" />
      </button>
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
        {index + 1}
      </span>
      {customer ? (
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium leading-snug">
            {customer.first_name} {customer.last_name}
          </p>
          <p className="truncate text-xs text-muted-foreground">
            {customer.address_line1}, {customer.address_city}
          </p>
        </div>
      ) : (
        <span className="text-sm text-muted-foreground">Unknown stop</span>
      )}
    </div>
  );
}

/* ---------- Empty state (no routes) ---------- */

function EmptyState({ onCreateClick }: { onCreateClick: () => void }) {
  const fakeStops = [
    { num: 1, name: "Sarah Johnson", addr: "123 Oak St" },
    { num: 2, name: "Mike Chen", addr: "456 Elm Ave" },
    { num: 3, name: "Lisa Park", addr: "789 Pine Rd" },
  ];

  return (
    <div className="flex flex-col items-center px-4 py-16">
      <div className="mx-auto max-w-lg text-center">
        <div className="mx-auto mb-5 flex size-14 items-center justify-center rounded-2xl bg-primary/10">
          <Truck className="size-7 text-primary" />
        </div>

        <h2 className="text-2xl font-semibold tracking-tight">
          Plan your daily routes
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
          Routes help you organize your technicians' stops for the day. Create a
          route, add customer stops, then drag to reorder or auto-optimize by
          distance.
        </p>

        {/* Visual example */}
        <div className="mx-auto mt-8 max-w-xs">
          <p className="mb-3 text-left text-[11px] font-medium uppercase tracking-wider text-muted-foreground/70">
            Example route
          </p>
          <div className="space-y-2 opacity-60">
            {fakeStops.map((s) => (
              <div
                key={s.num}
                className="flex items-center gap-3 rounded-xl border border-dashed bg-muted/40 p-3"
              >
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-muted-foreground/15 text-xs font-bold text-muted-foreground">
                  {s.num}
                </span>
                <div className="text-left">
                  <p className="text-sm font-medium text-muted-foreground">
                    {s.name}
                  </p>
                  <p className="text-xs text-muted-foreground/70">{s.addr}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-2 flex items-center justify-center gap-1 text-xs text-muted-foreground/50">
            <Sparkles className="size-3" />
            <span>Auto-optimize reorders stops by distance</span>
          </div>
        </div>

        <Button onClick={onCreateClick} size="lg" className="mt-8 gap-2">
          <Plus className="size-4" />
          Create your first route
        </Button>
      </div>
    </div>
  );
}

/* ---------- "Select a route" placeholder ---------- */

function SelectRoutePlaceholder() {
  return (
    <Card className="flex h-full flex-col items-center justify-center border-dashed">
      <CardContent className="flex flex-col items-center py-16 text-center">
        <div className="mb-4 flex size-12 items-center justify-center rounded-2xl bg-muted">
          <RouteIcon className="size-6 text-muted-foreground" />
        </div>
        <p className="text-sm font-medium text-foreground">
          Select a route to get started
        </p>
        <p className="mt-1 max-w-[220px] text-xs leading-relaxed text-muted-foreground">
          Click a route from the list on the left to see its stops, reorder
          them, or add new customers.
        </p>
      </CardContent>
    </Card>
  );
}

/* ---------- Main component ---------- */

export function RoutesClient({
  routes: initial,
  customers,
  visits,
  companyId,
}: {
  routes: Route[];
  customers: CustomerInfo[];
  visits: VisitInfo[];
  companyId: string;
}) {
  const router = useRouter();
  const [routes, setRoutes] = useState(initial);
  const [selectedRoute, setSelectedRoute] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [newRoute, setNewRoute] = useState({
    name: "",
    assigned_tech: "",
    route_date: "",
  });

  const sensors = useSensors(useSensor(PointerSensor));

  const selected = routes.find((r) => r.id === selectedRoute);
  const stops = (selected?.stop_order ?? []) as string[];
  const customerMap = new Map(customers.map((c) => [c.id, c]));

  /* --- CRUD / actions --- */

  async function createRoute() {
    const res = await fetch("/api/routes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newRoute),
    });
    if (res.ok) {
      const route = await res.json();
      setRoutes([route, ...routes]);
      setCreateOpen(false);
      setSelectedRoute(route.id);
      setNewRoute({ name: "", assigned_tech: "", route_date: "" });
    }
  }

  async function updateStopOrder(routeId: string, order: string[]) {
    await fetch(`/api/routes/${routeId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stop_order: order }),
    });
  }

  function handleDragEnd(event: DragEndEvent) {
    if (!selected) return;
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIdx = stops.indexOf(active.id as string);
    const newIdx = stops.indexOf(over.id as string);
    const reordered = arrayMove(stops, oldIdx, newIdx);

    setRoutes(
      routes.map((r) =>
        r.id === selected.id ? { ...r, stop_order: reordered } : r
      )
    );
    updateStopOrder(selected.id, reordered);
  }

  function addCustomerToRoute(customerId: string) {
    if (!selected || stops.includes(customerId)) return;
    const updated = [...stops, customerId];
    setRoutes(
      routes.map((r) =>
        r.id === selected.id ? { ...r, stop_order: updated } : r
      )
    );
    updateStopOrder(selected.id, updated);
  }

  function optimizeRoute() {
    if (!selected || stops.length < 2) return;

    const withCoords = stops
      .map((id) => ({ id, c: customerMap.get(id) }))
      .filter((s) => s.c?.lat != null && s.c?.lng != null);

    if (withCoords.length < 2) return;

    const sorted: string[] = [withCoords[0].id];
    const remaining = withCoords.slice(1);

    while (remaining.length > 0) {
      const last = customerMap.get(sorted[sorted.length - 1])!;
      let nearest = 0;
      let nearestDist = Infinity;

      for (let i = 0; i < remaining.length; i++) {
        const c = customerMap.get(remaining[i].id)!;
        const d = Math.sqrt(
          Math.pow(Number(c.lat) - Number(last.lat), 2) +
            Math.pow(Number(c.lng) - Number(last.lng), 2)
        );
        if (d < nearestDist) {
          nearest = i;
          nearestDist = d;
        }
      }
      sorted.push(remaining[nearest].id);
      remaining.splice(nearest, 1);
    }

    const noCoords = stops.filter(
      (id) => !withCoords.find((s) => s.id === id)
    );

    const final = [...sorted, ...noCoords];
    setRoutes(
      routes.map((r) =>
        r.id === selected.id ? { ...r, stop_order: final } : r
      )
    );
    updateStopOrder(selected.id, final);
  }

  async function completeRoute() {
    if (!selected) return;
    await fetch(`/api/routes/${selected.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "completed" }),
    });
    setRoutes(
      routes.map((r) =>
        r.id === selected.id ? { ...r, status: "completed" } : r
      )
    );
  }

  /* --- Create Route dialog (shared between header button and empty state) --- */

  const createDialog = (
    <Dialog open={createOpen} onOpenChange={setCreateOpen}>
      <DialogTrigger className="inline-flex items-center justify-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary/90">
        <Plus className="size-4" />
        Create Route
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create a new route</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 pt-2">
          <div className="space-y-1.5">
            <Label>Route Name</Label>
            <Input
              value={newRoute.name}
              onChange={(e) =>
                setNewRoute({ ...newRoute, name: e.target.value })
              }
              placeholder="e.g. North Henderson Tue"
            />
          </div>
          <div className="space-y-1.5">
            <Label>Assigned Technician</Label>
            <Input
              value={newRoute.assigned_tech}
              onChange={(e) =>
                setNewRoute({ ...newRoute, assigned_tech: e.target.value })
              }
              placeholder="e.g. Jake"
            />
          </div>
          <div className="space-y-1.5">
            <Label>Date</Label>
            <Input
              type="date"
              value={newRoute.route_date}
              onChange={(e) =>
                setNewRoute({ ...newRoute, route_date: e.target.value })
              }
            />
          </div>
          <Button
            className="w-full"
            onClick={createRoute}
            disabled={!newRoute.name || !newRoute.route_date}
          >
            Create Route
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );

  /* --- Render --- */

  // Full empty state: no routes exist
  if (routes.length === 0) {
    return (
      <div className="space-y-6">
        <div className="flex items-end justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Routes</h1>
            <p className="mt-0.5 text-sm text-muted-foreground">
              Organize your technicians' daily stops and optimize drive time.
            </p>
          </div>
          {createDialog}
        </div>

        <EmptyState onCreateClick={() => setCreateOpen(true)} />
      </div>
    );
  }

  // Normal state: routes exist
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Routes</h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Organize your technicians' daily stops and optimize drive time.
          </p>
        </div>
        {createDialog}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Route list */}
        <div className="space-y-2 lg:col-span-1">
          {routes.map((r) => {
            const isSelected = selectedRoute === r.id;
            const stopCount = ((r.stop_order as string[]) ?? []).length;

            return (
              <Card
                key={r.id}
                className={`cursor-pointer transition-all ${
                  isSelected
                    ? "border-primary bg-primary/[0.03] ring-2 ring-primary/30 shadow-sm"
                    : "hover:bg-muted/40 hover:shadow-sm"
                }`}
                onClick={() => setSelectedRoute(r.id)}
              >
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold leading-snug">
                        {r.name}
                      </p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <CalendarDays className="size-3" />
                          {formatRouteDate(r.route_date)}
                        </span>
                        {r.assigned_tech && (
                          <span className="inline-flex items-center gap-1">
                            <User className="size-3" />
                            {r.assigned_tech}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="size-3" />
                          {stopCount} {stopCount === 1 ? "stop" : "stops"}
                        </span>
                      </div>
                    </div>
                    <Badge
                      variant="outline"
                      className={`shrink-0 text-[10px] font-medium ${statusColor(r.status)}`}
                    >
                      {statusLabel(r.status)}
                    </Badge>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        {/* Route detail */}
        <div className="lg:col-span-2">
          {selected ? (
            <Card>
              <CardHeader className="pb-4">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <CardTitle className="text-base font-semibold">
                      {selected.name}
                    </CardTitle>
                    {/* Route stats */}
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <CalendarDays className="size-3.5" />
                        {formatRouteDate(selected.route_date)}
                      </span>
                      {selected.assigned_tech && (
                        <span className="inline-flex items-center gap-1">
                          <User className="size-3.5" />
                          {selected.assigned_tech}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1">
                        <Hash className="size-3.5" />
                        {stops.length} {stops.length === 1 ? "stop" : "stops"}
                      </span>
                      <Badge
                        variant="outline"
                        className={`text-[10px] font-medium ${statusColor(selected.status)}`}
                      >
                        {statusLabel(selected.status)}
                      </Badge>
                    </div>
                  </div>
                  <div className="flex shrink-0 gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={optimizeRoute}
                      disabled={stops.length < 2}
                      className="gap-1.5"
                    >
                      <Sparkles className="size-3.5" />
                      Optimize
                    </Button>
                    {selected.status !== "completed" && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={completeRoute}
                        className="gap-1.5"
                      >
                        <CheckCircle2 className="size-3.5" />
                        Complete
                      </Button>
                    )}
                  </div>
                </div>
              </CardHeader>

              <CardContent className="space-y-4">
                {/* Stop list */}
                {stops.length > 0 ? (
                  <DndContext
                    sensors={sensors}
                    collisionDetection={closestCenter}
                    onDragEnd={handleDragEnd}
                  >
                    <SortableContext
                      items={stops}
                      strategy={verticalListSortingStrategy}
                    >
                      <div className="space-y-2">
                        {stops.map((custId, i) => (
                          <SortableStop
                            key={custId}
                            id={custId}
                            customer={customerMap.get(custId)}
                            index={i}
                          />
                        ))}
                      </div>
                    </SortableContext>
                  </DndContext>
                ) : (
                  <div className="flex flex-col items-center rounded-xl border border-dashed bg-muted/30 py-10 text-center">
                    <MapPin className="mb-2 size-6 text-muted-foreground/50" />
                    <p className="text-sm font-medium text-muted-foreground">
                      No stops on this route yet
                    </p>
                    <p className="mt-0.5 max-w-[260px] text-xs text-muted-foreground/70">
                      Add customers from the list below. Once you have two or
                      more stops you can drag to reorder or auto-optimize.
                    </p>
                    <ArrowRight className="mt-3 size-4 rotate-90 text-muted-foreground/30" />
                  </div>
                )}

                {/* Add customer to route */}
                {customers.filter((c) => !stops.includes(c.id)).length > 0 && (
                  <div className="border-t pt-4">
                    <p className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Add customer to route
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {customers
                        .filter((c) => !stops.includes(c.id))
                        .slice(0, 20)
                        .map((c) => (
                          <Button
                            key={c.id}
                            size="sm"
                            variant="outline"
                            className="h-8 gap-1.5 text-xs"
                            onClick={() => addCustomerToRoute(c.id)}
                          >
                            <MapPin className="size-3" />
                            {c.first_name} {c.last_name}
                          </Button>
                        ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          ) : (
            <SelectRoutePlaceholder />
          )}
        </div>
      </div>
    </div>
  );
}
