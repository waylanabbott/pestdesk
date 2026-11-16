"use client";

import { useState, useEffect, useCallback } from "react";
import { Plus, Loader2, Beaker, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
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
import { BarcodeScanner } from "@/components/scanner/barcode-scanner";
import {
  APPLICATION_METHODS,
  MEASUREMENT_UNITS,
  TARGET_PESTS,
  TARGET_AREAS,
} from "@/lib/pest-presets";

interface Product {
  id: string;
  name: string;
  epa_number: string | null;
  active_ingredient: string | null;
  unit: string;
  application_method: string | null;
  default_dilution_rate: string | null;
}

interface VisitProduct {
  id: string;
  product: Product | Product[] | null;
  quantity_used: number | null;
  application_location: string | null;
  target_pest: string | null;
  application_method: string | null;
  square_footage: number | null;
  unit: string | null;
  target_areas: string[] | null;
}

interface VisitProductsProps {
  customerId: string;
  visitId: string;
}

export function VisitProducts({ customerId, visitId }: VisitProductsProps) {
  const [visitProducts, setVisitProducts] = useState<VisitProduct[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [saving, setSaving] = useState(false);
  const [selectedProductId, setSelectedProductId] = useState("");
  const [scannedProduct, setScannedProduct] = useState<Product | null>(null);
  const [removeTarget, setRemoveTarget] = useState<VisitProduct | null>(null);
  const [removing, setRemoving] = useState(false);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const [form, setForm] = useState({
    quantity_used: "",
    application_method: "",
    target_pest: "",
    application_location: "",
    square_footage: "",
    unit: "fl oz",
    target_areas: [] as string[],
  });

  useEffect(() => {
    Promise.all([
      fetch(
        `/api/customers/${customerId}/visits/${visitId}/products`
      ).then((r) => r.json()),
      fetch("/api/products").then((r) => r.json()),
    ])
      .then(([vp, prods]) => {
        if (Array.isArray(vp)) setVisitProducts(vp);
        if (Array.isArray(prods))
          setProducts(
            prods.filter(
              (p: Product & { active?: boolean }) => p.active !== false
            )
          );
      })
      .finally(() => setLoading(false));
  }, [customerId, visitId]);

  const handleScan = useCallback(async (barcode: string) => {
    try {
      const res = await fetch(
        `/api/products/lookup?barcode=${encodeURIComponent(barcode)}`
      );
      const data = await res.json();
      if (data.found && data.product) {
        setScannedProduct(data.product);
        setSelectedProductId(data.product.id);
        prefillFromProduct(data.product);
        setShowAdd(true);
      } else {
        setSelectedProductId("");
        setScannedProduct(null);
        setShowAdd(true);
      }
    } catch {
      setShowAdd(true);
    }
  }, []);

  async function removeProduct() {
    if (!removeTarget) return;
    setRemoving(true);
    setRemoveError(null);
    try {
      const res = await fetch(
        `/api/customers/${customerId}/visits/${visitId}/products?id=${removeTarget.id}`,
        { method: "DELETE" }
      );
      if (!res.ok) {
        setRemoveError("Could not remove this product. Please try again.");
        return;
      }
      setVisitProducts((prev) => prev.filter((vp) => vp.id !== removeTarget.id));
      setRemoveTarget(null);
    } catch {
      setRemoveError("Could not remove this product. Please try again.");
    } finally {
      setRemoving(false);
    }
  }

  function prefillFromProduct(product: Product) {
    setForm((f) => ({
      ...f,
      application_method: product.application_method ?? f.application_method,
      unit: product.unit ?? f.unit,
    }));
  }

  function handleProductSelect(productId: string) {
    setSelectedProductId(productId);
    const product = products.find((p) => p.id === productId);
    if (product) prefillFromProduct(product);
  }

  async function addVisitProduct() {
    const productId = selectedProductId || scannedProduct?.id;
    if (!productId) return;
    setSaving(true);
    try {
      const res = await fetch(
        `/api/customers/${customerId}/visits/${visitId}/products`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            product_id: productId,
            quantity_used: form.quantity_used
              ? parseFloat(form.quantity_used)
              : null,
            application_location: form.application_location || null,
            target_pest: form.target_pest || null,
            application_method: form.application_method || null,
            square_footage: form.square_footage
              ? parseFloat(form.square_footage)
              : null,
            unit: form.unit || null,
            target_areas:
              form.target_areas.length > 0 ? form.target_areas : null,
          }),
        }
      );
      if (res.ok) {
        const vp = await res.json();
        setVisitProducts((prev) => [...prev, vp]);
        resetForm();
      }
    } finally {
      setSaving(false);
    }
  }

  function resetForm() {
    setSelectedProductId("");
    setScannedProduct(null);
    setForm({
      quantity_used: "",
      application_method: "",
      target_pest: "",
      application_location: "",
      square_footage: "",
      unit: "fl oz",
      target_areas: [],
    });
    setShowAdd(false);
  }

  function toggleTargetArea(area: string) {
    setForm((f) => ({
      ...f,
      target_areas: f.target_areas.includes(area)
        ? f.target_areas.filter((a) => a !== area)
        : [...f.target_areas, area],
    }));
  }

  function getProduct(vp: VisitProduct): Product | null {
    if (!vp.product) return null;
    return Array.isArray(vp.product) ? vp.product[0] : vp.product;
  }

  if (loading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-6">
          <Loader2 className="size-5 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle>Products Used</CardTitle>
          <div className="flex gap-2">
            <BarcodeScanner onScan={handleScan} />
            <Dialog
              open={showAdd}
              onOpenChange={(o) => {
                setShowAdd(o);
                if (!o) resetForm();
              }}
            >
              <DialogTrigger className="inline-flex items-center justify-center gap-1.5 rounded-md border border-input bg-background px-3 py-1.5 text-sm font-medium whitespace-nowrap hover:bg-accent hover:text-accent-foreground pointer-coarse:min-h-11">
                <Plus className="size-4" /> Add Product
              </DialogTrigger>
              <DialogContent className="max-w-lg">
                <DialogHeader>
                  <DialogTitle>
                    {scannedProduct
                      ? `Scanned: ${scannedProduct.name}`
                      : "Log Product Usage"}
                  </DialogTitle>
                </DialogHeader>
                <div className="space-y-3 max-h-[70vh] overflow-y-auto pr-1">
                  {!scannedProduct && (
                    <div>
                      <Label>Product</Label>
                      <Select
                        value={selectedProductId}
                        onValueChange={(v) => v && handleProductSelect(v)}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select a product" />
                        </SelectTrigger>
                        <SelectContent>
                          {products.map((p) => (
                            <SelectItem key={p.id} value={p.id}>
                              {p.name}
                              {p.epa_number ? ` (EPA: ${p.epa_number})` : ""}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}

                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <Label>Amount Applied</Label>
                      <Input
                        type="number"
                        step="0.1"
                        value={form.quantity_used}
                        onChange={(e) =>
                          setForm((f) => ({
                            ...f,
                            quantity_used: e.target.value,
                          }))
                        }
                        placeholder="0.0"
                      />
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
                      <Label>Sq. Footage</Label>
                      <Input
                        type="number"
                        value={form.square_footage}
                        onChange={(e) =>
                          setForm((f) => ({
                            ...f,
                            square_footage: e.target.value,
                          }))
                        }
                        placeholder="0"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label>Application Method</Label>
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
                      <Label>Target Pest</Label>
                      <Select
                        value={form.target_pest}
                        onValueChange={(v) =>
                          v && setForm((f) => ({ ...f, target_pest: v }))
                        }
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select pest" />
                        </SelectTrigger>
                        <SelectContent>
                          {TARGET_PESTS.map((p) => (
                            <SelectItem key={p} value={p}>
                              {p}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div>
                    <Label>Target Areas</Label>
                    <div className="mt-1 flex flex-wrap gap-1.5 rounded-lg border p-2 max-h-32 overflow-y-auto">
                      {TARGET_AREAS.map((area) => (
                        <button
                          key={area}
                          type="button"
                          onClick={() => toggleTargetArea(area)}
                          className={`rounded-full px-2.5 py-1 text-xs transition-colors ${
                            form.target_areas.includes(area)
                              ? "bg-primary text-primary-foreground"
                              : "bg-muted text-muted-foreground hover:bg-muted/80"
                          }`}
                        >
                          {area}
                        </button>
                      ))}
                    </div>
                  </div>

                  <Button
                    onClick={addVisitProduct}
                    disabled={
                      saving || (!selectedProductId && !scannedProduct)
                    }
                    className="w-full"
                  >
                    {saving ? (
                      <Loader2 className="mr-1.5 size-4 animate-spin" />
                    ) : null}
                    Log Product
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {visitProducts.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-4 text-center">
            <Beaker className="size-6 text-muted-foreground/50" />
            <p className="text-xs text-muted-foreground">
              No products logged for this visit yet.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {visitProducts.map((vp) => {
              const prod = getProduct(vp);
              return (
                <div
                  key={vp.id}
                  className="flex items-center justify-between gap-2 rounded-lg border p-2.5"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium">
                      {prod?.name ?? "Unknown product"}
                    </p>
                    <div className="flex flex-wrap gap-x-3 text-xs text-muted-foreground">
                      {vp.quantity_used != null && (
                        <span>
                          {vp.quantity_used} {vp.unit ?? prod?.unit ?? "oz"}
                        </span>
                      )}
                      {vp.application_method && (
                        <span>{vp.application_method}</span>
                      )}
                      {vp.square_footage != null && vp.square_footage > 0 && (
                        <span>{vp.square_footage} sq ft</span>
                      )}
                      {vp.target_pest && <span>{vp.target_pest}</span>}
                      {vp.target_areas &&
                        vp.target_areas.length > 0 && (
                          <span>{vp.target_areas.join(", ")}</span>
                        )}
                      {prod?.epa_number && (
                        <span>EPA: {prod.epa_number}</span>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label={`Remove ${prod?.name ?? "product"}`}
                    className="flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground outline-none hover:bg-destructive/10 hover:text-destructive focus-visible:ring-3 focus-visible:ring-ring/50 pointer-coarse:size-11"
                    onClick={() => {
                      setRemoveError(null);
                      setRemoveTarget(vp);
                    }}
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>

      <ConfirmDialog
        open={!!removeTarget}
        onOpenChange={(open) => {
          if (!open) setRemoveTarget(null);
        }}
        title="Remove product?"
        description={
          <>
            This removes{" "}
            <span className="font-medium text-foreground">
              {(removeTarget && getProduct(removeTarget)?.name) ?? "this product"}
            </span>{" "}
            from the visit record. This cannot be undone.
          </>
        }
        confirmLabel="Remove product"
        busyLabel="Removing..."
        busy={removing}
        error={removeError}
        onConfirm={removeProduct}
      />
    </Card>
  );
}
