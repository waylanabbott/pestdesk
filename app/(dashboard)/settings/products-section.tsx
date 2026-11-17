"use client";

import { useState, useEffect } from "react";
import { Plus, Trash2, Package, Loader2, Sparkles } from "lucide-react";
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
import {
  APPLICATION_METHODS,
  MEASUREMENT_UNITS,
} from "@/lib/pest-presets";

interface Product {
  id: string;
  name: string;
  active_ingredient: string | null;
  epa_number: string | null;
  barcode_value: string | null;
  category: string;
  unit: string;
  cost_per_unit: number | null;
  active: boolean;
  manufacturer: string | null;
  sds_link: string | null;
  label_link: string | null;
  default_dilution_rate: string | null;
  application_method: string | null;
}

const CATEGORIES = [
  "insecticide",
  "herbicide",
  "rodenticide",
  "fungicide",
  "repellent",
  "bait",
  "dust",
  "aerosol",
  "granular",
  "other",
];

export function ProductsSection() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: "",
    active_ingredient: "",
    epa_number: "",
    barcode_value: "",
    category: "insecticide",
    unit: "fl oz",
    cost_per_unit: "",
    manufacturer: "",
    sds_link: "",
    label_link: "",
    default_dilution_rate: "",
    application_method: "",
  });

  useEffect(() => {
    fetch("/api/products")
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) setProducts(data);
      })
      .finally(() => setLoading(false));
  }, []);

  async function seedDefaults() {
    setSeeding(true);
    try {
      const res = await fetch("/api/products/seed", { method: "POST" });
      if (res.ok) {
        const fresh = await fetch("/api/products").then((r) => r.json());
        if (Array.isArray(fresh)) setProducts(fresh);
      }
    } finally {
      setSeeding(false);
    }
  }

  async function addProduct() {
    if (!form.name.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          cost_per_unit: form.cost_per_unit
            ? parseFloat(form.cost_per_unit)
            : null,
          manufacturer: form.manufacturer || null,
          sds_link: form.sds_link || null,
          label_link: form.label_link || null,
          default_dilution_rate: form.default_dilution_rate || null,
          application_method: form.application_method || null,
        }),
      });
      if (res.ok) {
        const product = await res.json();
        setProducts((prev) =>
          [...prev, product].sort((a, b) => a.name.localeCompare(b.name))
        );
        setForm({
          name: "",
          active_ingredient: "",
          epa_number: "",
          barcode_value: "",
          category: "insecticide",
          unit: "fl oz",
          cost_per_unit: "",
          manufacturer: "",
          sds_link: "",
          label_link: "",
          default_dilution_rate: "",
          application_method: "",
        });
        setShowAdd(false);
      }
    } finally {
      setSaving(false);
    }
  }

  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);

  async function deleteProduct(id: string) {
    const res = await fetch(`/api/products/${id}`, { method: "DELETE" });
    if (res.ok) {
      setProducts((prev) => prev.filter((p) => p.id !== id));
    }
  }

  async function toggleActive(id: string, active: boolean) {
    const res = await fetch(`/api/products/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active }),
    });
    if (res.ok) {
      setProducts((prev) =>
        prev.map((p) => (p.id === id ? { ...p, active } : p))
      );
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>Product Catalog</CardTitle>
          <div className="flex gap-2">
            <Button
              size="sm"
              className="pointer-coarse:h-11 pointer-coarse:px-3"
              variant="outline"
              onClick={seedDefaults}
              disabled={seeding}
            >
              {seeding ? (
                <Loader2 className="mr-1.5 size-4 animate-spin" />
              ) : (
                <Sparkles className="mr-1.5 size-4" />
              )}
              Seed Defaults
            </Button>
            <Dialog open={showAdd} onOpenChange={setShowAdd}>
              <DialogTrigger className="inline-flex items-center justify-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary/90">
                <Plus className="size-4" /> Add Product
              </DialogTrigger>
              <DialogContent className="max-w-lg">
                <DialogHeader>
                  <DialogTitle>Add Product</DialogTitle>
                </DialogHeader>
                <div className="space-y-3 max-h-[70vh] overflow-y-auto pr-1">
                  <div>
                    <Label>Product Name *</Label>
                    <Input
                      value={form.name}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, name: e.target.value }))
                      }
                      placeholder="Advion Ant Gel"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label>Active Ingredient</Label>
                      <Input
                        value={form.active_ingredient}
                        onChange={(e) =>
                          setForm((f) => ({
                            ...f,
                            active_ingredient: e.target.value,
                          }))
                        }
                        placeholder="Indoxacarb 0.05%"
                      />
                    </div>
                    <div>
                      <Label>EPA Number</Label>
                      <Input
                        value={form.epa_number}
                        onChange={(e) =>
                          setForm((f) => ({
                            ...f,
                            epa_number: e.target.value,
                          }))
                        }
                        placeholder="100-1498"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label>Manufacturer</Label>
                      <Input
                        value={form.manufacturer}
                        onChange={(e) =>
                          setForm((f) => ({
                            ...f,
                            manufacturer: e.target.value,
                          }))
                        }
                        placeholder="Syngenta"
                      />
                    </div>
                    <div>
                      <Label>Barcode</Label>
                      <Input
                        value={form.barcode_value}
                        onChange={(e) =>
                          setForm((f) => ({
                            ...f,
                            barcode_value: e.target.value,
                          }))
                        }
                        placeholder="Scan or type"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <Label>Category</Label>
                      <Select
                        value={form.category}
                        onValueChange={(v) =>
                          v && setForm((f) => ({ ...f, category: v }))
                        }
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {CATEGORIES.map((c) => (
                            <SelectItem key={c} value={c}>
                              {c.charAt(0).toUpperCase() + c.slice(1)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label>Unit</Label>
                      <Select
                        value={form.unit}
                        onValueChange={(v) =>
                          v && setForm((f) => ({ ...f, unit: v }))
                        }
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {MEASUREMENT_UNITS.map((u) => (
                            <SelectItem key={u.value} value={u.value}>
                              {u.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label>Cost/Unit ($)</Label>
                      <Input
                        type="number"
                        step="0.01"
                        value={form.cost_per_unit}
                        onChange={(e) =>
                          setForm((f) => ({
                            ...f,
                            cost_per_unit: e.target.value,
                          }))
                        }
                        placeholder="0.00"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label>Default Application Method</Label>
                      <Select
                        value={form.application_method}
                        onValueChange={(v) =>
                          v &&
                          setForm((f) => ({ ...f, application_method: v }))
                        }
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select method" />
                        </SelectTrigger>
                        <SelectContent>
                          {APPLICATION_METHODS.map((m) => (
                            <SelectItem key={m} value={m}>
                              {m}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label>Default Dilution</Label>
                      <Input
                        value={form.default_dilution_rate}
                        onChange={(e) =>
                          setForm((f) => ({
                            ...f,
                            default_dilution_rate: e.target.value,
                          }))
                        }
                        placeholder="1 oz per gal"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label>SDS Link</Label>
                      <Input
                        value={form.sds_link}
                        onChange={(e) =>
                          setForm((f) => ({
                            ...f,
                            sds_link: e.target.value,
                          }))
                        }
                        placeholder="https://..."
                      />
                    </div>
                    <div>
                      <Label>Label Link</Label>
                      <Input
                        value={form.label_link}
                        onChange={(e) =>
                          setForm((f) => ({
                            ...f,
                            label_link: e.target.value,
                          }))
                        }
                        placeholder="https://..."
                      />
                    </div>
                  </div>

                  <Button
                    onClick={addProduct}
                    disabled={saving || !form.name.trim()}
                    className="w-full"
                  >
                    {saving ? (
                      <Loader2 className="mr-1.5 size-4 animate-spin" />
                    ) : null}
                    Add Product
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="size-5 animate-spin text-muted-foreground" />
          </div>
        ) : products.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-8 text-center">
            <Package className="size-8 text-muted-foreground/50" />
            <p className="text-sm text-muted-foreground">
              No products yet. Add manually or seed common pest control
              chemicals.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {products.map((p) => (
              <div
                key={p.id}
                className={`flex items-center justify-between rounded-lg border p-3 ${
                  !p.active ? "opacity-50" : ""
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-medium">
                      {p.name}
                    </span>
                    <Badge variant="secondary" className="text-[10px]">
                      {p.category}
                    </Badge>
                    {!p.active && (
                      <Badge
                        variant="secondary"
                        className="text-[10px] bg-red-100 text-red-800"
                      >
                        Inactive
                      </Badge>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                    {p.active_ingredient && (
                      <span>{p.active_ingredient}</span>
                    )}
                    {p.epa_number && <span>EPA: {p.epa_number}</span>}
                    {p.manufacturer && <span>{p.manufacturer}</span>}
                    {p.application_method && (
                      <span>{p.application_method}</span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <Button
                    size="sm"
                    className="pointer-coarse:h-11 pointer-coarse:px-3"
                    variant="ghost"
                    onClick={() => toggleActive(p.id, !p.active)}
                  >
                    {p.active ? "Deactivate" : "Activate"}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="pointer-coarse:h-11 pointer-coarse:px-3 text-red-500 hover:text-red-700"
                    aria-label={`Delete ${p.name}`}
                    onClick={() => setDeleteTarget(p)}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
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
        title="Delete product?"
        description={<>This removes <span className="font-medium text-foreground">{deleteTarget?.name}</span> from your product catalog. This cannot be undone.</>}
        confirmLabel="Delete product"
        busyLabel="Deleting..."
        onConfirm={async () => {
          if (!deleteTarget) return;
          await deleteProduct(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </Card>
  );
}
