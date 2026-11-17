"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Plus, Trash2, Loader2, User } from "lucide-react";
import { toast } from "sonner";

export interface Technician {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  color: string;
  active: boolean;
}

interface TechniciansFormProps {
  companyId: string;
  initialTechnicians: Technician[];
}

const COLORS = [
  "#3b82f6", "#ef4444", "#22c55e", "#f59e0b",
  "#8b5cf6", "#ec4899", "#06b6d4", "#f97316",
];

export function TechniciansForm({ companyId, initialTechnicians }: TechniciansFormProps) {
  const [techs, setTechs] = useState<Technician[]>(initialTechnicians);
  const [adding, setAdding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");

  async function addTech() {
    if (!name.trim()) return;
    setSaving(true);
    const color = COLORS[techs.length % COLORS.length];
    const res = await fetch("/api/technicians", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: name.trim(), phone: phone.trim(), email: email.trim(), color }),
    });
    if (res.ok) {
      const tech = await res.json();
      setTechs((prev) => [...prev, tech]);
      setName("");
      setPhone("");
      setEmail("");
      setAdding(false);
      toast.success(`Added ${tech.name}`);
    } else {
      toast.error("Failed to add technician");
    }
    setSaving(false);
  }

  const [removeTarget, setRemoveTarget] = useState<Technician | null>(null);

  async function removeTech(id: string) {
    const res = await fetch(`/api/technicians?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      setTechs((prev) => prev.filter((t) => t.id !== id));
      toast.success("Technician removed");
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">Technicians</h2>
          <p className="text-sm text-muted-foreground">
            Add your team members so you can assign them to service visits.
          </p>
        </div>
        {!adding && (
          <Button variant="outline" size="sm" onClick={() => setAdding(true)} className="pointer-coarse:h-11 pointer-coarse:px-3 gap-1.5">
            <Plus className="h-4 w-4" />
            Add Tech
          </Button>
        )}
      </div>

      {techs.length === 0 && !adding && (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-8 text-center">
            <User className="mb-2 h-8 w-8 text-muted-foreground/50" />
            <p className="text-sm text-muted-foreground">No technicians added yet</p>
            <Button variant="outline" size="sm" className="pointer-coarse:h-11 pointer-coarse:px-3 mt-3 gap-1.5" onClick={() => setAdding(true)}>
              <Plus className="h-4 w-4" />
              Add Your First Technician
            </Button>
          </CardContent>
        </Card>
      )}

      {techs.map((t) => (
        <Card key={t.id}>
          <CardContent className="flex items-center gap-3 py-3">
            <div
              className="h-8 w-8 rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0"
              style={{ backgroundColor: t.color }}
            >
              {t.name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-medium text-sm">{t.name}</p>
              <p className="text-xs text-muted-foreground truncate">
                {[t.phone, t.email].filter(Boolean).join(" · ") || "No contact info"}
              </p>
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-muted-foreground hover:text-red-600"
              aria-label={`Remove ${t.name}`}
              onClick={() => setRemoveTarget(t)}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </CardContent>
        </Card>
      ))}

      {adding && (
        <Card className="border-primary/30">
          <CardContent className="space-y-3 py-4">
            <div>
              <Label>Name *</Label>
              <Input
                placeholder="e.g. Mike Johnson"
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoFocus
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label>Phone</Label>
                <Input
                  placeholder="(555) 123-4567"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>
              <div>
                <Label>Email</Label>
                <Input
                  type="email"
                  placeholder="mike@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
            </div>
            <div className="flex gap-2 justify-end">
              <Button
                variant="outline"
                size="sm"
                className="pointer-coarse:h-11 pointer-coarse:px-3"
                onClick={() => {
                  setAdding(false);
                  setName("");
                  setPhone("");
                  setEmail("");
                }}
              >
                Cancel
              </Button>
              <Button size="sm" className="pointer-coarse:h-11 pointer-coarse:px-3" onClick={addTech} disabled={saving || !name.trim()}>
                {saving && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
                Add Technician
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <ConfirmDialog
        open={!!removeTarget}
        onOpenChange={(open) => {
          if (!open) setRemoveTarget(null);
        }}
        title="Remove technician?"
        description={<>This removes <span className="font-medium text-foreground">{removeTarget?.name}</span> from your team list. This cannot be undone.</>}
        confirmLabel="Remove technician"
        busyLabel="Removing..."
        onConfirm={async () => {
          if (!removeTarget) return;
          await removeTech(removeTarget.id);
          setRemoveTarget(null);
        }}
      />
    </div>
  );
}
