"use client";

import { useState, useEffect, useCallback } from "react";
import { Plus, Loader2, Beaker, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import { BarcodeScanner } from "@/components/scanner/barcode-scanner";

interface Product {
  id: string;
  name: string;
  epa_number: string | null;
  active_ingredient: string | null;
  unit: string;
}

interface VisitProduct {
  id: string;
  product: Product | Product[] | null;
  quantity_used: number | null;
  application_location: string | null;
  target_pest: string | null;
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
  const [form, setForm] = useState({
    quantity_used: "",
    application_location: "",
    target_pest: "",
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
        if (Array.isArray(prods)) setProducts(prods.filter((p: Product & { active?: boolean }) => p.active !== false));
      })
      .finally(() => setLoading(false));
  }, [customerId, visitId]);

  const handleScan = useCallback(
    async (barcode: string) => {
      try {
        const res = await fetch(
          `/api/products/lookup?barcode=${encodeURIComponent(barcode)}`
        );
        const data = await res.json();
        if (data.found && data.product) {
          setScannedProduct(data.product);
          setSelectedProductId(data.product.id);
          setShowAdd(true);
        } else {
          setSelectedProductId("");
          setScannedProduct(null);
          setShowAdd(true);
        }
      } catch {
        setShowAdd(true);
      }
    },
    []
  );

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
    setForm({ quantity_used: "", application_location: "", target_pest: "" });
    setShowAdd(false);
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
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm">Products Used</CardTitle>
          <div className="flex gap-2">
            <BarcodeScanner onScan={handleScan} />
            <Dialog open={showAdd} onOpenChange={(o) => { setShowAdd(o); if (!o) resetForm(); }}>
              <DialogTrigger className="inline-flex items-center justify-center gap-1.5 rounded-md border border-input bg-background px-3 py-1.5 text-sm font-medium hover:bg-accent hover:text-accent-foreground">
                <Plus className="size-4" /> Add Product
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>
                    {scannedProduct
                      ? `Scanned: ${scannedProduct.name}`
                      : "Add Product to Visit"}
                  </DialogTitle>
                </DialogHeader>
                <div className="space-y-3">
                  {!scannedProduct && (
                    <div>
                      <Label>Product</Label>
                      <Select
                        value={selectedProductId}
                        onValueChange={(v) => v && setSelectedProductId(v)}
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
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label>
                        Quantity (
                        {scannedProduct?.unit ||
                          products.find((p) => p.id === selectedProductId)
                            ?.unit ||
                          "oz"}
                        )
                      </Label>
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
                      <Label>Target Pest</Label>
                      <Input
                        value={form.target_pest}
                        onChange={(e) =>
                          setForm((f) => ({
                            ...f,
                            target_pest: e.target.value,
                          }))
                        }
                        placeholder="Ants, roaches..."
                      />
                    </div>
                  </div>
                  <div>
                    <Label>Application Location</Label>
                    <Input
                      value={form.application_location}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          application_location: e.target.value,
                        }))
                      }
                      placeholder="Exterior perimeter, kitchen baseboards..."
                    />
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
                    Add to Visit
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
                  className="flex items-center justify-between rounded-lg border p-2.5"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium">
                      {prod?.name ?? "Unknown product"}
                    </p>
                    <div className="flex flex-wrap gap-x-3 text-xs text-muted-foreground">
                      {vp.quantity_used != null && (
                        <span>
                          {vp.quantity_used} {prod?.unit ?? "oz"}
                        </span>
                      )}
                      {vp.application_location && (
                        <span>{vp.application_location}</span>
                      )}
                      {vp.target_pest && <span>{vp.target_pest}</span>}
                      {prod?.epa_number && (
                        <span>EPA: {prod.epa_number}</span>
                      )}
                    </div>
                  </div>
                  <Trash2 className="size-4 shrink-0 cursor-pointer text-muted-foreground hover:text-red-500" />
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
