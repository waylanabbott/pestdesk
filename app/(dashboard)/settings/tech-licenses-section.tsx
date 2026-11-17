"use client";

import { useState, useEffect } from "react";
import { Plus, Trash2, ShieldCheck, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { LICENSE_TYPES } from "@/lib/pest-presets";

interface TechLicense {
  id: string;
  technician_name: string;
  license_number: string;
  license_type: string;
  state: string | null;
  issued_date: string | null;
  expiration_date: string | null;
  status: string;
}

const US_STATES = [
  "AL","AK","AZ","AR","CA","CO","CT","DE","FL","GA",
  "HI","ID","IL","IN","IA","KS","KY","LA","ME","MD",
  "MA","MI","MN","MS","MO","MT","NE","NV","NH","NJ",
  "NM","NY","NC","ND","OH","OK","OR","PA","RI","SC",
  "SD","TN","TX","UT","VT","VA","WA","WV","WI","WY",
];

export function TechLicensesSection() {
  const [licenses, setLicenses] = useState<TechLicense[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [saving, setSaving] = useState(false);
  const [stateError, setStateError] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [form, setForm] = useState({
    technician_name: "",
    license_number: "",
    license_type: "Certified Applicator",
    state: "",
    issued_date: "",
    expiration_date: "",
  });

  useEffect(() => {
    fetch("/api/tech-licenses")
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) setLicenses(data);
      })
      .finally(() => setLoading(false));
  }, []);

  async function addLicense() {
    if (!form.technician_name.trim() || !form.license_number.trim()) return;
    if (!form.state) {
      setStateError(true);
      return;
    }
    setSaving(true);
    setSaveError(null);
    try {
      const res = await fetch("/api/tech-licenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          issued_date: form.issued_date || null,
          expiration_date: form.expiration_date || null,
        }),
      });
      if (res.ok) {
        const license = await res.json();
        setLicenses((prev) =>
          [...prev, license].sort((a, b) =>
            a.technician_name.localeCompare(b.technician_name)
          )
        );
        setForm({
          technician_name: "",
          license_number: "",
          license_type: "Certified Applicator",
          state: "",
          issued_date: "",
          expiration_date: "",
        });
        setShowAdd(false);
      } else {
        const data = await res.json().catch(() => null);
        setSaveError(data?.error ?? "Could not save this license. Please try again.");
      }
    } catch {
      setSaveError("Could not save this license. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  const [deleteTarget, setDeleteTarget] = useState<TechLicense | null>(null);

  async function deleteLicense(id: string) {
    const res = await fetch(`/api/tech-licenses/${id}`, { method: "DELETE" });
    if (res.ok) {
      setLicenses((prev) => prev.filter((l) => l.id !== id));
    }
  }

  function getStatusColor(license: TechLicense) {
    if (license.status === "expired") return "bg-red-100 text-red-800";
    if (license.status === "pending") return "bg-yellow-100 text-yellow-800";
    if (license.expiration_date) {
      const exp = new Date(license.expiration_date);
      const now = new Date();
      const daysUntil = Math.floor(
        (exp.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
      );
      if (daysUntil < 0) return "bg-red-100 text-red-800";
      if (daysUntil < 60) return "bg-yellow-100 text-yellow-800";
    }
    return "bg-green-100 text-green-800";
  }

  function getStatusLabel(license: TechLicense) {
    if (license.status === "expired") return "Expired";
    if (license.status === "pending") return "Pending";
    if (license.expiration_date) {
      const exp = new Date(license.expiration_date);
      const now = new Date();
      const daysUntil = Math.floor(
        (exp.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
      );
      if (daysUntil < 0) return "Expired";
      if (daysUntil < 60) return `Expires in ${daysUntil}d`;
    }
    return "Active";
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>Technician Licenses</CardTitle>
          <Dialog open={showAdd} onOpenChange={setShowAdd}>
            <DialogTrigger className="inline-flex items-center justify-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 pointer-coarse:min-h-11">
              <Plus className="size-4" /> Add License
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <DialogTitle>Add Technician License</DialogTitle>
              </DialogHeader>
              <div className="space-y-3">
                <div>
                  <Label>Technician Name *</Label>
                  <Input
                    value={form.technician_name}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        technician_name: e.target.value,
                      }))
                    }
                    placeholder="John Smith"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label>License Number *</Label>
                    <Input
                      value={form.license_number}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          license_number: e.target.value,
                        }))
                      }
                      placeholder="CA-12345"
                    />
                  </div>
                  <div>
                    <Label>License Type</Label>
                    <Select
                      value={form.license_type}
                      onValueChange={(v) =>
                        v && setForm((f) => ({ ...f, license_type: v }))
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {LICENSE_TYPES.map((t) => (
                          <SelectItem key={t} value={t}>
                            {t}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div>
                  <Label>State *</Label>
                  <Select
                    value={form.state}
                    onValueChange={(v) => {
                      if (!v) return;
                      setForm((f) => ({ ...f, state: v }));
                      setStateError(false);
                    }}
                  >
                    <SelectTrigger
                      aria-invalid={stateError}
                      aria-describedby={stateError ? "license-state-error" : undefined}
                    >
                      <SelectValue placeholder="Select state" />
                    </SelectTrigger>
                    <SelectContent>
                      {US_STATES.map((s) => (
                        <SelectItem key={s} value={s}>
                          {s}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {stateError && (
                    <p id="license-state-error" role="alert" className="mt-1 text-sm text-destructive">
                      Select the state that issued this license.
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label>Issued Date</Label>
                    <Input
                      type="date"
                      value={form.issued_date}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          issued_date: e.target.value,
                        }))
                      }
                    />
                  </div>
                  <div>
                    <Label>Expiration Date</Label>
                    <Input
                      type="date"
                      value={form.expiration_date}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          expiration_date: e.target.value,
                        }))
                      }
                    />
                  </div>
                </div>

                {saveError && (
                  <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
                    {saveError}
                  </p>
                )}

                <Button
                  onClick={addLicense}
                  disabled={
                    saving ||
                    !form.technician_name.trim() ||
                    !form.license_number.trim()
                  }
                  className="w-full"
                >
                  {saving ? (
                    <Loader2 className="mr-1.5 size-4 animate-spin" />
                  ) : null}
                  Add License
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="size-5 animate-spin text-muted-foreground" />
          </div>
        ) : licenses.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-8 text-center">
            <ShieldCheck className="size-8 text-muted-foreground/50" />
            <p className="text-sm text-muted-foreground">
              No technician licenses tracked yet. Add licenses to stay compliant
              with state Department of Agriculture audits.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {licenses.map((l) => (
              <div
                key={l.id}
                className="flex items-center justify-between rounded-lg border p-3"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-medium">
                      {l.technician_name}
                    </span>
                    <Badge variant="secondary" className="text-[10px]">
                      {l.license_type}
                    </Badge>
                    <Badge
                      variant="secondary"
                      className={`text-[10px] ${getStatusColor(l)}`}
                    >
                      {getStatusLabel(l)}
                    </Badge>
                  </div>
                  <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                    <span>#{l.license_number}</span>
                    {l.state && <span>{l.state}</span>}
                    {l.expiration_date && (
                      <span>
                        Expires:{" "}
                        {new Date(l.expiration_date).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  className="pointer-coarse:h-11 pointer-coarse:px-3 text-red-500 hover:text-red-700"
                  aria-label={`Delete license ${l.license_number}`}
                  onClick={() => setDeleteTarget(l)}
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </CardContent>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete license?"
        description={<>This removes license <span className="font-medium text-foreground">{deleteTarget?.license_number}</span> for {deleteTarget?.technician_name}. This cannot be undone.</>}
        confirmLabel="Delete license"
        busyLabel="Deleting..."
        onConfirm={async () => {
          if (!deleteTarget) return;
          await deleteLicense(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </Card>
  );
}
