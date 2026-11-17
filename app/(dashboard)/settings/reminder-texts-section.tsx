"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

// One switch for every reminder text the company sends.
export function ReminderTextsSection({ enabled: initialEnabled }: { enabled: boolean }) {
  const [enabled, setEnabled] = useState(initialEnabled);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  async function save(next: boolean) {
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch("/api/company/reminders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled: next }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        setMessage({ ok: false, text: data?.error ?? "Could not save the setting. Please try again." });
        return;
      }
      setEnabled(next);
      setMessage({ ok: true, text: next ? "Reminder texts are on." : "Reminder texts are off." });
    } catch {
      setMessage({ ok: false, text: "Could not save the setting. Please try again." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Reminder Texts</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <label className="flex items-start gap-3 text-sm pointer-coarse:min-h-11 pointer-coarse:items-center">
          <input
            type="checkbox"
            checked={enabled}
            disabled={saving}
            onChange={(e) => save(e.target.checked)}
            className="mt-0.5 size-4 shrink-0 rounded border-gray-300 pointer-coarse:mt-0 pointer-coarse:size-5"
          />
          <span>Text customers a reminder the day before</span>
        </label>
        <p className="text-sm text-muted-foreground">
          Sends each customer one text the morning before an appointment or scheduled visit.
          Anyone who replied STOP is never texted.
        </p>
        {message && (
          <p
            role={message.ok ? "status" : "alert"}
            className={
              message.ok
                ? "rounded-lg bg-muted px-3 py-2 text-sm"
                : "rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
            }
          >
            {message.text}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
