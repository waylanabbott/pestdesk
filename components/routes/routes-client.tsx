"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Plus,
  GripVertical,
  MapPin,
  CheckCircle2,
  Sparkles,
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

function statusColor(s: string) {
  if (s === "active") return "bg-blue-100 text-blue-800";
  if (s === "completed") return "bg-green-100 text-green-800";
  return "bg-gray-100 text-gray-800";
}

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
      className="flex items-center gap-3 rounded-lg border bg-background p-3"
    >
      <button {...attributes} {...listeners} className="cursor-grab">
        <GripVertical className="size-4 text-muted-foreground" />
      </button>
      <span className="flex size-6 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
        {index + 1}
      </span>
      {customer ? (
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">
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

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Routes</h1>
        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogTrigger className="inline-flex items-center justify-center gap-2 rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary/90">
            <Plus className="size-4" /> Create Route
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create Route</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 pt-2">
              <div>
                <Label>Route Name</Label>
                <Input
                  value={newRoute.name}
                  onChange={(e) =>
                    setNewRoute({ ...newRoute, name: e.target.value })
                  }
                  placeholder="e.g. North Henderson Tue"
                />
              </div>
              <div>
                <Label>Assigned Tech</Label>
                <Input
                  value={newRoute.assigned_tech}
                  onChange={(e) =>
                    setNewRoute({ ...newRoute, assigned_tech: e.target.value })
                  }
                />
              </div>
              <div>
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
                Create
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {/* Route list */}
        <div className="space-y-2 lg:col-span-1">
          {routes.length === 0 ? (
            <Card>
              <CardContent className="py-8 text-center text-sm text-muted-foreground">
                No routes yet. Create one to start planning.
              </CardContent>
            </Card>
          ) : (
            routes.map((r) => (
              <Card
                key={r.id}
                className={`cursor-pointer transition-colors hover:bg-muted/50 ${selectedRoute === r.id ? "ring-2 ring-primary" : ""}`}
                onClick={() => setSelectedRoute(r.id)}
              >
                <CardContent className="pt-4">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">{r.name}</span>
                    <Badge className={`text-[10px] ${statusColor(r.status)}`}>
                      {r.status}
                    </Badge>
                  </div>
                  <div className="mt-1 text-xs text-muted-foreground">
                    {r.route_date}
                    {r.assigned_tech && ` · ${r.assigned_tech}`}
                    {` · ${((r.stop_order as string[]) ?? []).length} stops`}
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>

        {/* Route detail */}
        <div className="lg:col-span-2">
          {selected ? (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-sm">{selected.name}</CardTitle>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={optimizeRoute}
                    disabled={stops.length < 2}
                  >
                    <Sparkles className="mr-1 size-3" /> Optimize
                  </Button>
                  {selected.status !== "completed" && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={completeRoute}
                    >
                      <CheckCircle2 className="mr-1 size-3" /> Complete Route
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <DndContext
                  sensors={sensors}
                  collisionDetection={closestCenter}
                  onDragEnd={handleDragEnd}
                >
                  <SortableContext
                    items={stops}
                    strategy={verticalListSortingStrategy}
                  >
                    {stops.map((custId, i) => (
                      <SortableStop
                        key={custId}
                        id={custId}
                        customer={customerMap.get(custId)}
                        index={i}
                      />
                    ))}
                  </SortableContext>
                </DndContext>

                {stops.length === 0 && (
                  <p className="py-4 text-center text-sm text-muted-foreground">
                    No stops yet. Add customers below.
                  </p>
                )}

                <div className="border-t pt-3">
                  <p className="mb-2 text-xs font-medium text-muted-foreground">
                    Add customer to route:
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
                          className="h-7 text-xs"
                          onClick={() => addCustomerToRoute(c.id)}
                        >
                          <MapPin className="mr-1 size-3" />
                          {c.first_name} {c.last_name}
                        </Button>
                      ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardContent className="py-12 text-center text-sm text-muted-foreground">
                Select a route to view details
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
