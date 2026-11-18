"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

interface LateFeeProps {
  enabled: boolean;
  days: number;
  amount: number;
  feeType: string;
}

export function LateFeeSection({
  enabled: initialEnabled,
  days: initialDays,
  amount: initialAmount,
  feeType: initialType,
}: LateFeeProps) {
  const [enabled, setEnabled] = useState(initialEnabled);
  const [days, setDays] = useState(String(initialDays));
  const [amount, setAmount] = useState(String(initialAmount));
  const [feeType, setFeeType] = useState(initialType);
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    try {
      const res = await fetch("/api/company", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          late_fee_enabled: enabled,
          late_fee_days: parseInt(days) || 30,
          late_fee_amount: parseFloat(amount) || 25,
          late_fee_type: feeType,
        }),
      });
      if (res.ok) {
        toast.success("Late fee settings saved");
      } else {
        const data = await res.json().catch(() => null);
        toast.error(data?.error ?? "Failed to save");
      }
    } catch {
      toast.error("Failed to save");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Late Fees</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => setEnabled(e.target.checked)}
            className="size-4 rounded border-gray-300"
          />
          Automatically apply late fees to overdue invoices
        </label>

        {enabled && (
          <div className="space-y-3 rounded-lg border p-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <Label className="text-xs">Apply after</Label>
                <div className="flex items-center gap-1.5">
                  <Input
                    type="number"
                    min="1"
                    value={days}
                    onChange={(e) => setDays(e.target.value)}
                    className="w-20"
                  />
                  <span className="text-sm text-muted-foreground">days overdue</span>
                </div>
              </div>
              <div>
                <Label className="text-xs">Fee type</Label>
                <Select value={feeType} onValueChange={(v) => v && setFeeType(v)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="flat">Flat amount</SelectItem>
                    <SelectItem value="percent">Percentage</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs">
                  {feeType === "flat" ? "Amount ($)" : "Percentage (%)"}
                </Label>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              {feeType === "flat"
                ? `A $${parseFloat(amount || "0").toFixed(2)} fee will be added to invoices more than ${days} days past due.`
                : `A ${amount}% fee will be added to the subtotal of invoices more than ${days} days past due.`}
            </p>
          </div>
        )}

        <Button size="sm" className="h-9 px-2.5 text-sm pointer-coarse:h-11" onClick={save} disabled={saving}>
          {saving && <Loader2 className="mr-1.5 size-4 animate-spin" />}
          Save
        </Button>
      </CardContent>
    </Card>
  );
}
