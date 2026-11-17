"use client";

import { useState, useEffect, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Plus, Trash2, MapPin, Clock, Calendar } from "lucide-react";

interface RouteZone {
  id: string;
  name: string;
  zip_codes: string[];
  schedule_days: number[];
  week_type: "every" | "odd" | "even";
}

const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const DAY_FULL = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

const WINDOW_OPTIONS = [
  { value: 60, label: "1 hour" },
  { value: 90, label: "1.5 hours" },
  { value: 120, label: "2 hours" },
  { value: 180, label: "3 hours" },
  { value: 240, label: "4 hours" },
];

export function RouteZonesSection() {
  const [zones, setZones] = useState<RouteZone[]>([]);
  const [startTime, setStartTime] = useState("08:00");
  const [endTime, setEndTime] = useState("17:00");
  const [windowMinutes, setWindowMinutes] = useState(120);
  const [loading, setLoading] = useState(true);
  const [savingHours, setSavingHours] = useState(false);
  const [hoursSaved, setHoursSaved] = useState(false);

  const [newZoneName, setNewZoneName] = useState("");
  const [newZoneZips, setNewZoneZips] = useState("");
  const [newZoneDays, setNewZoneDays] = useState<number[]>([]);
  const [newZoneWeekType, setNewZoneWeekType] = useState<
    "every" | "odd" | "even"
  >("every");
  const [creatingZone, setCreatingZone] = useState(false);
  const [showNewForm, setShowNewForm] = useState(false);

  const loadZones = useCallback(async () => {
    const res = await fetch("/api/route-zones");
    const data = await res.json();
    setZones(data.zones ?? []);
    setStartTime(data.service_start_time ?? "08:00");
    setEndTime(data.service_end_time ?? "17:00");
    setWindowMinutes(data.appointment_window_minutes ?? 120);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadZones();
  }, [loadZones]);

  async function saveHours() {
    setSavingHours(true);
    await fetch("/api/route-zones", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "update_hours",
        service_start_time: startTime,
        service_end_time: endTime,
        appointment_window_minutes: windowMinutes,
      }),
    });
    setSavingHours(false);
    setHoursSaved(true);
    setTimeout(() => setHoursSaved(false), 2000);
  }

  async function createZone() {
    if (!newZoneName.trim() || !newZoneZips.trim() || newZoneDays.length === 0)
      return;

    setCreatingZone(true);
    const zipCodes = newZoneZips
      .split(/[,\s]+/)
      .map((z) => z.trim())
      .filter((z) => /^\d{5}$/.test(z));

    await fetch("/api/route-zones", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "create_zone",
        name: newZoneName.trim(),
        zip_codes: zipCodes,
        schedule_days: newZoneDays,
        week_type: newZoneWeekType,
      }),
    });

    setNewZoneName("");
    setNewZoneZips("");
    setNewZoneDays([]);
    setNewZoneWeekType("every");
    setShowNewForm(false);
    setCreatingZone(false);
    loadZones();
  }

  const [deleteTarget, setDeleteTarget] = useState<RouteZone | null>(null);

  async function deleteZone(id: string) {
    await fetch("/api/route-zones", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "delete_zone", id }),
    });
    loadZones();
  }

  function toggleDay(day: number) {
    setNewZoneDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  }

  function formatDays(days: number[]) {
    return days
      .sort((a, b) => a - b)
      .map((d) => DAY_LABELS[d])
      .join(", ");
  }

  function formatWeekType(wt: string) {
    if (wt === "odd") return "odd weeks";
    if (wt === "even") return "even weeks";
    return "every week";
  }

  function formatTime(t: string) {
    const [h, m] = t.split(":").map(Number);
    const period = h >= 12 ? "PM" : "AM";
    const hour = h > 12 ? h - 12 : h === 0 ? 12 : h;
    return m === 0 ? `${hour} ${period}` : `${hour}:${m.toString().padStart(2, "0")} ${period}`;
  }

  if (loading) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-sm text-muted-foreground">
          Loading route configuration...
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Service Hours */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Clock className="size-5" />
            Service Hours & Windows
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            Set your operating hours and the appointment window size the bot
            offers customers (e.g. &quot;between 10 AM – 12 PM&quot;).
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label>Start Time</Label>
              <Input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                {formatTime(startTime)}
              </p>
            </div>
            <div className="space-y-2">
              <Label>End Time</Label>
              <Input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                {formatTime(endTime)}
              </p>
            </div>
            <div className="space-y-2">
              <Label>Window Size</Label>
              <Select
                value={String(windowMinutes)}
                onValueChange={(v) => setWindowMinutes(Number(v))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {WINDOW_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={String(opt.value)}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                Bot says &quot;between 10 AM – {windowMinutes === 60 ? "11 AM" : windowMinutes === 90 ? "11:30 AM" : "12 PM"}&quot;
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Button onClick={saveHours} disabled={savingHours}>
              {savingHours ? "Saving..." : "Save Hours"}
            </Button>
            {hoursSaved && (
              <span className="text-sm text-green-600">Saved</span>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Route Zones */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <MapPin className="size-5" />
                Route Zones
              </CardTitle>
              <p className="mt-1 text-sm text-muted-foreground">
                Group zip codes into zones and assign service days. The bot uses
                these to suggest appointments when you&apos;re already in the
                area.
              </p>
            </div>
            {!showNewForm && (
              <Button
                size="sm"
                className="pointer-coarse:h-11 pointer-coarse:px-3"
                variant="outline"
                onClick={() => setShowNewForm(true)}
              >
                <Plus className="mr-1 size-4" />
                Add Zone
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Existing zones */}
          {zones.length === 0 && !showNewForm && (
            <p className="py-4 text-center text-sm text-muted-foreground">
              No route zones configured. Add zones so the bot can suggest
              appointments when technicians are already nearby.
            </p>
          )}

          {zones.map((zone) => (
            <div
              key={zone.id}
              className="flex items-start justify-between rounded-lg border p-4"
            >
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <p className="font-medium">{zone.name}</p>
                  <Badge variant="secondary" className="text-xs">
                    {formatWeekType(zone.week_type)}
                  </Badge>
                </div>
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Calendar className="size-3.5" />
                  {formatDays(zone.schedule_days)}
                </div>
                <div className="flex flex-wrap gap-1">
                  {zone.zip_codes.map((zip) => (
                    <Badge key={zip} variant="outline" className="text-xs">
                      {zip}
                    </Badge>
                  ))}
                </div>
              </div>
              <Button
                size="icon"
                variant="ghost"
                className="text-muted-foreground hover:text-destructive"
                aria-label={`Delete zone ${zone.name}`}
                onClick={() => setDeleteTarget(zone)}
              >
                <Trash2 className="size-4" />
              </Button>
            </div>
          ))}

          {/* New zone form */}
          {showNewForm && (
            <>
              <Separator />
              <div className="space-y-4 rounded-lg border border-dashed p-4">
                <p className="text-sm font-medium">New Route Zone</p>

                <div className="space-y-2">
                  <Label>Zone Name</Label>
                  <Input
                    placeholder="e.g. Henderson / East Valley"
                    value={newZoneName}
                    onChange={(e) => setNewZoneName(e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <Label>Zip Codes</Label>
                  <Input
                    placeholder="89002, 89011, 89012"
                    value={newZoneZips}
                    onChange={(e) => setNewZoneZips(e.target.value)}
                  />
                  <p className="text-xs text-muted-foreground">
                    Comma-separated. The bot matches incoming customers to
                    these zips.
                  </p>
                </div>

                <div className="space-y-2">
                  <Label>Service Days</Label>
                  <div className="flex flex-wrap gap-2">
                    {DAY_FULL.map((day, i) => (
                      <Button
                        key={day}
                        type="button"
                        size="sm"
                        variant={
                          newZoneDays.includes(i) ? "default" : "outline"
                        }
                        onClick={() => toggleDay(i)}
                        className="pointer-coarse:h-11 pointer-coarse:px-3 min-w-[60px]"
                      >
                        {DAY_LABELS[i]}
                      </Button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Frequency</Label>
                  <Select
                    value={newZoneWeekType}
                    onValueChange={(v) =>
                      setNewZoneWeekType(v as "every" | "odd" | "even")
                    }
                  >
                    <SelectTrigger className="w-[200px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="every">Every week</SelectItem>
                      <SelectItem value="odd">Odd weeks only</SelectItem>
                      <SelectItem value="even">Even weeks only</SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">
                    Use odd/even for bi-monthly scheduling — alternate which
                    weeks this zone gets serviced.
                  </p>
                </div>

                <div className="flex gap-2">
                  <Button
                    onClick={createZone}
                    disabled={
                      creatingZone ||
                      !newZoneName.trim() ||
                      !newZoneZips.trim() ||
                      newZoneDays.length === 0
                    }
                  >
                    {creatingZone ? "Creating..." : "Create Zone"}
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={() => {
                      setShowNewForm(false);
                      setNewZoneName("");
                      setNewZoneZips("");
                      setNewZoneDays([]);
                      setNewZoneWeekType("every");
                    }}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete route zone?"
        description={<>This removes the zone <span className="font-medium text-foreground">{deleteTarget?.name}</span> and its zip codes. This cannot be undone.</>}
        confirmLabel="Delete zone"
        busyLabel="Deleting..."
        onConfirm={async () => {
          if (!deleteTarget) return;
          await deleteZone(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}
