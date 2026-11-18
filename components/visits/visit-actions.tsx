"use client";

import { useState } from "react";
import { CalendarClock, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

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

export const TIME_OPTIONS = generateTimeOptions();

interface VisitActionsProps {
  customerId: string;
  visit: { id: string; scheduled_date: string; scheduled_time_slot: string | null };
  // Who and what the visit is, for the dialog text: "Testy McTestface on 2026-12-08".
  label: string;
  onChanged: () => void;
  className?: string;
}

// Reschedule and Cancel for a visit that is still scheduled.
export function VisitActions({ customerId, visit, label, onChanged, className }: VisitActionsProps) {
  const [slotStart, slotEnd] = (visit.scheduled_time_slot ?? "").split(" - ");
  const [rescheduleOpen, setRescheduleOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [date, setDate] = useState(visit.scheduled_date);
  const [timeStart, setTimeStart] = useState(slotStart ?? "");
  const [timeEnd, setTimeEnd] = useState(slotEnd ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function openReschedule() {
    setDate(visit.scheduled_date);
    setTimeStart(slotStart ?? "");
    setTimeEnd(slotEnd ?? "");
    setError(null);
    setRescheduleOpen(true);
  }

  // Returns true when the visit was changed.
  async function update(body: Record<string, unknown>, fallback: string): Promise<boolean> {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/customers/${customerId}/visits/${visit.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        setError(data?.error ?? fallback);
        return false;
      }
      // The visit is saved even when its Google Calendar event could not follow.
      const saved = await res.json().catch(() => null);
      if (saved?.calendar_warning) toast.warning(saved.calendar_warning, { duration: 10000 });
      onChanged();
      return true;
    } catch {
      setError(fallback);
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function saveReschedule() {
    if (!date) {
      setError("Choose a date.");
      return;
    }
    const slot = timeStart && timeEnd ? `${timeStart} - ${timeEnd}` : timeStart || null;
    const ok = await update(
      { scheduled_date: date, scheduled_time_slot: slot },
      "Could not reschedule the visit. Please try again."
    );
    if (ok) setRescheduleOpen(false);
  }

  const actionButton = "h-7 gap-1 px-2 text-xs pointer-coarse:h-11 pointer-coarse:px-3";

  return (
    // The card these sit on is itself clickable; keep clicks (including ones
    // bubbling out of the dialogs) from opening the customer page.
    <div className={cn("flex flex-wrap gap-1", className)} onClick={(e) => e.stopPropagation()}>
      <Button size="sm" variant="outline" className={actionButton} onClick={openReschedule}>
        <CalendarClock className="size-3.5" />
        Reschedule
      </Button>
      <Button
        size="sm"
        variant="ghost"
        className={cn(actionButton, "text-muted-foreground")}
        onClick={() => {
          setError(null);
          setCancelOpen(true);
        }}
      >
        <XCircle className="size-3.5" />
        Cancel visit
      </Button>

      <Dialog open={rescheduleOpen} onOpenChange={setRescheduleOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reschedule visit</DialogTitle>
            <DialogDescription>{label}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 pt-2">
            {error && (
              <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {error}
              </p>
            )}
            <div>
              <Label htmlFor={`reschedule-date-${visit.id}`}>New date</Label>
              <Input
                id={`reschedule-date-${visit.id}`}
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label>Start time</Label>
                <Select value={timeStart || undefined} onValueChange={(v) => v && setTimeStart(v)}>
                  <SelectTrigger className="w-full" aria-label="Start time">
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
                <Label>End time</Label>
                <Select value={timeEnd || undefined} onValueChange={(v) => v && setTimeEnd(v)}>
                  <SelectTrigger className="w-full" aria-label="End time">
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
            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                className="pointer-coarse:h-11 pointer-coarse:px-3"
                onClick={() => setRescheduleOpen(false)}
                disabled={saving}
              >
                Keep as is
              </Button>
              <Button
                size="sm"
                className="pointer-coarse:h-11 pointer-coarse:px-3"
                onClick={saveReschedule}
                disabled={saving}
              >
                {saving ? "Saving..." : "Save new time"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={cancelOpen}
        onOpenChange={setCancelOpen}
        title="Cancel this visit?"
        description={
          <>
            This cancels the visit for <span className="font-medium text-foreground">{label}</span>. It
            stays on the customer&apos;s history as cancelled and is not scheduled again automatically.
          </>
        }
        confirmLabel="Cancel visit"
        busyLabel="Cancelling..."
        error={error}
        onConfirm={async () => {
          const ok = await update({ status: "cancelled" }, "Could not cancel the visit. Please try again.");
          if (ok) setCancelOpen(false);
        }}
      />
    </div>
  );
}
