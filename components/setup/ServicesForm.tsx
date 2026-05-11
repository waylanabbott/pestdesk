"use client";

import { useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import {
  Plus,
  Pencil,
  Trash2,
  Loader2,
  Globe,
  Repeat,
  Shield,
  Sparkles,
  ChevronDown,
  ChevronRight,
  X,
  Calendar,
  Info,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { COMMON_CHEMICALS, type Chemical } from "@/lib/types";

export interface Service {
  id?: string;
  company_id: string;
  name: string;
  description: string;
  base_price: number;
  recurring_price: number | null;
  duration_minutes: number;
  is_recurring: boolean;
  recurring_interval: string | null;
  service_category: "standard" | "specialty";
  price_modifiers: {
    severity_low: number;
    severity_medium: number;
    severity_high: number;
  };
  chemicals?: Chemical[];
}

interface ScrapedService {
  name: string;
  description: string;
  base_price: number;
  recurring_price: number | null;
  duration_minutes: number;
  price_estimated: boolean;
  service_category: "standard" | "specialty";
  is_recurring: boolean;
  pests_covered: string[];
}

interface ServicesFormProps {
  companyId: string;
  initialServices: Service[];
  initialWebsiteUrl?: string;
  nextHref?: string;
  onSave?: () => void;
}

const DURATION_OPTIONS = [
  { value: "30", label: "30 minutes" },
  { value: "60", label: "60 minutes" },
  { value: "90", label: "90 minutes" },
  { value: "120", label: "120 minutes" },
];

const RECURRING_INTERVALS = [
  { value: "monthly", label: "Monthly" },
  { value: "bi_monthly", label: "Bi-monthly (every 2 months)" },
  { value: "quarterly", label: "Quarterly (every 3 months)" },
  { value: "semi_annual", label: "Semi-annual (every 6 months)" },
  { value: "annual", label: "Annual" },
];

const defaultModifiers = {
  severity_low: 1.0,
  severity_medium: 1.2,
  severity_high: 1.5,
};

const STANDARD_PESTS = [
  "ant",
  "cockroach",
  "spider",
  "cricket",
  "earwig",
  "fly",
  "silverfish",
  "centipede",
  "millipede",
  "general pest",
  "residential pest",
];

function isStandardPest(name: string): boolean {
  const lower = name.toLowerCase();
  return STANDARD_PESTS.some((p) => lower.includes(p));
}

function emptyService(companyId: string): Service {
  return {
    company_id: companyId,
    name: "",
    description: "",
    base_price: 0,
    recurring_price: null,
    duration_minutes: 60,
    is_recurring: false,
    recurring_interval: null,
    service_category: "specialty",
    price_modifiers: { ...defaultModifiers },
    chemicals: [],
  };
}

export function ServicesForm({
  companyId,
  initialServices,
  initialWebsiteUrl,
  nextHref,
  onSave,
}: ServicesFormProps) {
  const router = useRouter();
  const supabase = createClient();
  const [services, setServices] = useState<Service[]>(initialServices);
  const [editingService, setEditingService] = useState<Service | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [websiteUrl, setWebsiteUrl] = useState(initialWebsiteUrl ?? "");
  const [scraping, setScraping] = useState(false);
  const [scrapedServices, setScrapedServices] = useState<
    ScrapedService[] | null
  >(null);
  const [expandedCards, setExpandedCards] = useState<Set<number>>(new Set());
  const [newPestInput, setNewPestInput] = useState("");
  const [intervalPopup, setIntervalPopup] = useState<Service | null>(null);
  const [intervalSaving, setIntervalSaving] = useState(false);
  const [showChemicals, setShowChemicals] = useState(false);

  const openNewForm = useCallback(() => {
    setEditingService(emptyService(companyId));
    setIsNew(true);
  }, [companyId]);

  const openNewSpecialty = useCallback(() => {
    const s = emptyService(companyId);
    s.service_category = "specialty";
    s.is_recurring = false;
    setEditingService(s);
    setIsNew(true);
  }, [companyId]);

  const handleChangeInterval = useCallback(async (service: Service, newInterval: string) => {
    setIntervalSaving(true);
    try {
      const { error } = await supabase
        .from("services")
        .update({ recurring_interval: newInterval })
        .eq("id", service.id!);
      if (error) throw error;
      setServices((prev) =>
        prev.map((s) => s.id === service.id ? { ...s, recurring_interval: newInterval } : s)
      );
      setIntervalPopup(null);
      toast.success(`Interval changed to ${newInterval.replace("_", "-")}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update interval");
    } finally {
      setIntervalSaving(false);
    }
  }, [supabase]);

  const openEditForm = useCallback((service: Service) => {
    const raw = service as Service & { price_modifier_json?: Record<string, number>; chemicals_json?: Chemical[] };
    setEditingService({
      ...service,
      price_modifiers: service.price_modifiers ?? raw.price_modifier_json as Service["price_modifiers"] ?? { ...defaultModifiers },
      service_category: service.service_category ?? "specialty",
      recurring_price: service.recurring_price ?? null,
      chemicals: service.chemicals ?? raw.chemicals_json ?? [],
    });
    setIsNew(false);
  }, []);

  const cancelEdit = useCallback(() => {
    setEditingService(null);
    setIsNew(false);
  }, []);

  const handleSave = useCallback(async () => {
    if (!editingService) return;

    if (!editingService.name.trim()) {
      toast.error("Service name is required");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        company_id: companyId,
        name: editingService.name.trim(),
        description: editingService.description.trim(),
        base_price: editingService.base_price,
        recurring_price: editingService.recurring_price,
        duration_minutes: editingService.duration_minutes,
        is_recurring: editingService.is_recurring,
        recurring_interval: editingService.is_recurring
          ? editingService.recurring_interval
          : null,
        service_category: editingService.service_category,
        price_modifier_json: editingService.price_modifiers,
        chemicals_json: (editingService.chemicals ?? []).filter((c) => c.name.trim()),
      };

      if (isNew) {
        const { data, error } = await supabase
          .from("services")
          .insert(payload)
          .select()
          .single();

        if (error) throw error;
        setServices((prev) => [...prev, data as Service]);
        toast.success("Service added");
      } else {
        const { data, error } = await supabase
          .from("services")
          .update(payload)
          .eq("id", editingService.id!)
          .select()
          .single();

        if (error) throw error;
        setServices((prev) =>
          prev.map((s) => (s.id === editingService.id ? (data as Service) : s))
        );
        toast.success("Service updated");
      }

      setEditingService(null);
      setIsNew(false);
      onSave?.();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to save service"
      );
    } finally {
      setSaving(false);
    }
  }, [editingService, isNew, companyId, supabase, onSave]);

  const handleDelete = useCallback(
    async (id: string) => {
      setDeleting(id);
      try {
        const { error } = await supabase
          .from("services")
          .delete()
          .eq("id", id);

        if (error) throw error;
        setServices((prev) => prev.filter((s) => s.id !== id));
        if (editingService?.id === id) {
          setEditingService(null);
          setIsNew(false);
        }
        toast.success("Service deleted");
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : "Failed to delete service"
        );
      } finally {
        setDeleting(null);
      }
    },
    [supabase, editingService]
  );

  // -----------------------------------------------------------------------
  // Website scraping
  // -----------------------------------------------------------------------

  const handleScrape = useCallback(async () => {
    if (!websiteUrl.trim()) {
      toast.error("Enter your website URL");
      return;
    }

    let url = websiteUrl.trim();
    if (!/^https?:\/\//i.test(url)) url = "https://" + url;

    setScraping(true);
    setScrapedServices(null);

    try {
      const res = await fetch("/api/scrape-website", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url, company_id: companyId }),
      });

      const data = await res.json();

      if (!res.ok) {
        toast.error(data.error ?? "Failed to scan website");
        return;
      }

      if (!data.services?.length) {
        toast.error("No services found on the website");
        return;
      }

      const enriched: ScrapedService[] = data.services.map(
        (s: {
          name: string;
          description: string;
          base_price: number;
          recurring_price?: number | null;
          duration_minutes: number;
          price_estimated: boolean;
          service_category?: string;
          pests_covered?: string[];
        }) => {
          const category =
            s.service_category === "standard" || isStandardPest(s.name)
              ? ("standard" as const)
              : ("specialty" as const);
          const recurringPrice =
            s.recurring_price ??
            (category === "standard"
              ? Math.round(s.base_price * 0.5)
              : null);
          return {
            ...s,
            recurring_price: recurringPrice,
            service_category: category,
            is_recurring: category === "standard",
            pests_covered: s.pests_covered ?? [],
          };
        }
      );

      setScrapedServices(enriched);
      toast.success(`Found ${enriched.length} services`);
    } catch {
      toast.error("Failed to connect to website");
    } finally {
      setScraping(false);
    }
  }, [websiteUrl, companyId]);

  const updateScraped = useCallback(
    (index: number, updates: Partial<ScrapedService>) => {
      setScrapedServices(
        (prev) =>
          prev?.map((s, i) => (i === index ? { ...s, ...updates } : s)) ?? null
      );
    },
    []
  );

  const removeScraped = useCallback((index: number) => {
    setScrapedServices(
      (prev) => prev?.filter((_, i) => i !== index) ?? null
    );
  }, []);

  const importScrapedServices = useCallback(async () => {
    if (!scrapedServices?.length) return;

    setSaving(true);
    try {
      const rows = scrapedServices.map((s) => ({
        company_id: companyId,
        name: s.name,
        description: s.description,
        base_price: s.base_price,
        recurring_price: s.recurring_price,
        duration_minutes: s.duration_minutes,
        is_recurring: s.is_recurring,
        recurring_interval: s.is_recurring ? "quarterly" : null,
        service_category: s.service_category,
        price_modifier_json: { ...defaultModifiers },
      }));

      const { data, error } = await supabase
        .from("services")
        .insert(rows)
        .select();

      if (error) throw error;

      setServices((prev) => [...prev, ...(data as Service[])]);
      setScrapedServices(null);
      toast.success(`Imported ${data.length} services`);
      onSave?.();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to import services"
      );
    } finally {
      setSaving(false);
    }
  }, [scrapedServices, companyId, supabase, onSave]);

  const handleContinue = useCallback(async () => {
    if (scrapedServices?.length) {
      await importScrapedServices();
    }
    if (nextHref) {
      router.push(nextHref);
    }
  }, [scrapedServices, importScrapedServices, nextHref, router]);

  // -----------------------------------------------------------------------
  // Inline form field updater
  // -----------------------------------------------------------------------

  function updateField<K extends keyof Service>(field: K, value: Service[K]) {
    setEditingService((prev) => (prev ? { ...prev, [field]: value } : null));
  }

  function updateModifier(
    key: keyof Service["price_modifiers"],
    value: number
  ) {
    setEditingService((prev) =>
      prev
        ? {
            ...prev,
            price_modifiers: { ...prev.price_modifiers, [key]: value },
          }
        : null
    );
  }

  // -----------------------------------------------------------------------
  // Render
  // -----------------------------------------------------------------------

  const standardServices = services.filter(
    (s) => s.service_category === "standard"
  );
  const specialtyServices = services.filter(
    (s) => s.service_category !== "standard"
  );

  return (
    <div className="space-y-4">
      {/* Website import */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Globe className="size-4" />
            Import from your website
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Enter your website URL and we&apos;ll scan it to find your services
            and pricing automatically. You can adjust everything before
            importing.
          </p>
          <div className="flex gap-2">
            <Input
              placeholder="e.g. abbottpest.com"
              value={websiteUrl}
              onChange={(e) => setWebsiteUrl(e.target.value)}
              disabled={scraping}
            />
            <Button onClick={handleScrape} disabled={scraping}>
              {scraping ? (
                <>
                  <Loader2 className="mr-1.5 size-4 animate-spin" />
                  Scanning...
                </>
              ) : (
                "Scan"
              )}
            </Button>
          </div>

          {scrapedServices && scrapedServices.length > 0 && (
            <div className="space-y-3 rounded-md border p-4">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium">
                  Found {scrapedServices.length} services — adjust before
                  importing:
                </p>
              </div>

              <div className="space-y-3">
                {scrapedServices.map((s, i) => (
                  <div
                    key={i}
                    className="space-y-2 rounded-md border bg-muted/30 p-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <Input
                        value={s.name}
                        onChange={(e) =>
                          updateScraped(i, { name: e.target.value })
                        }
                        className="font-medium"
                      />
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        onClick={() => removeScraped(i)}
                        className="shrink-0"
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>

                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      <div className="space-y-1">
                        <Label className="text-xs">One-time price</Label>
                        <Input
                          type="number"
                          min={0}
                          step={0.01}
                          value={s.base_price || ""}
                          onChange={(e) =>
                            updateScraped(i, {
                              base_price: parseFloat(e.target.value) || 0,
                            })
                          }
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Recurring price</Label>
                        <Input
                          type="number"
                          min={0}
                          step={0.01}
                          placeholder="—"
                          value={s.recurring_price ?? ""}
                          onChange={(e) =>
                            updateScraped(i, {
                              recurring_price: e.target.value
                                ? parseFloat(e.target.value)
                                : null,
                            })
                          }
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Duration</Label>
                        <select
                          className="h-9 w-full rounded-md border bg-background px-2 text-sm"
                          value={s.duration_minutes}
                          onChange={(e) =>
                            updateScraped(i, {
                              duration_minutes: parseInt(e.target.value),
                            })
                          }
                        >
                          {DURATION_OPTIONS.map((o) => (
                            <option key={o.value} value={o.value}>
                              {o.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Category</Label>
                        <select
                          className="h-9 w-full rounded-md border bg-background px-2 text-sm"
                          value={s.service_category}
                          onChange={(e) =>
                            updateScraped(i, {
                              service_category: e.target.value as
                                | "standard"
                                | "specialty",
                              is_recurring:
                                e.target.value === "standard"
                                  ? true
                                  : s.is_recurring,
                            })
                          }
                        >
                          <option value="standard">Standard</option>
                          <option value="specialty">Specialty</option>
                        </select>
                      </div>
                    </div>

                    {s.price_estimated && (
                      <p className="text-xs text-amber-600">
                        Price estimated — adjust to your actual rate
                      </p>
                    )}

                    {s.pests_covered.length > 0 && (
                      <div className="space-y-2">
                        <button
                          type="button"
                          className="flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
                          onClick={() => {
                            setExpandedCards((prev) => {
                              const next = new Set(prev);
                              if (next.has(i)) next.delete(i);
                              else next.add(i);
                              return next;
                            });
                          }}
                        >
                          {expandedCards.has(i) ? (
                            <ChevronDown className="size-3.5" />
                          ) : (
                            <ChevronRight className="size-3.5" />
                          )}
                          {s.pests_covered.length} pests covered — click to
                          edit
                        </button>

                        {expandedCards.has(i) && (
                          <div className="space-y-2 rounded-md border bg-background p-2">
                            <div className="flex flex-wrap gap-1.5">
                              {s.pests_covered.map((pest, pi) => (
                                <span
                                  key={pi}
                                  className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-xs font-medium"
                                >
                                  {pest}
                                  <button
                                    type="button"
                                    className="rounded-full hover:bg-destructive/20 hover:text-destructive"
                                    onClick={() => {
                                      const updated =
                                        s.pests_covered.filter(
                                          (_, idx) => idx !== pi
                                        );
                                      updateScraped(i, {
                                        pests_covered: updated,
                                        description: `Covers: ${updated.join(", ")}`,
                                      });
                                    }}
                                  >
                                    <X className="size-3" />
                                  </button>
                                </span>
                              ))}
                            </div>
                            <div className="flex gap-1.5">
                              <Input
                                placeholder="Add a pest..."
                                className="h-7 text-xs"
                                value={
                                  expandedCards.has(i) ? newPestInput : ""
                                }
                                onChange={(e) =>
                                  setNewPestInput(e.target.value)
                                }
                                onKeyDown={(e) => {
                                  if (
                                    e.key === "Enter" &&
                                    newPestInput.trim()
                                  ) {
                                    e.preventDefault();
                                    const updated = [
                                      ...s.pests_covered,
                                      newPestInput.trim(),
                                    ];
                                    updateScraped(i, {
                                      pests_covered: updated,
                                      description: `Covers: ${updated.join(", ")}`,
                                    });
                                    setNewPestInput("");
                                  }
                                }}
                              />
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                className="h-7 text-xs"
                                onClick={() => {
                                  if (newPestInput.trim()) {
                                    const updated = [
                                      ...s.pests_covered,
                                      newPestInput.trim(),
                                    ];
                                    updateScraped(i, {
                                      pests_covered: updated,
                                      description: `Covers: ${updated.join(", ")}`,
                                    });
                                    setNewPestInput("");
                                  }
                                }}
                              >
                                Add
                              </Button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <div className="flex gap-2 pt-1">
                <Button
                  size="sm"
                  onClick={importScrapedServices}
                  disabled={saving}
                >
                  {saving && (
                    <Loader2 className="mr-1.5 size-4 animate-spin" />
                  )}
                  Import {scrapedServices.length} Services
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setScrapedServices(null)}
                >
                  Dismiss
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Quick tips banner */}
      {services.length > 0 && !editingService && (
        <div className="rounded-lg border border-blue-200 bg-blue-50 p-4 dark:border-blue-900 dark:bg-blue-950/30">
          <div className="flex gap-3">
            <Info className="mt-0.5 size-4 shrink-0 text-blue-600" />
            <div className="space-y-1 text-sm">
              <p className="font-medium text-blue-900 dark:text-blue-100">Review your services before continuing</p>
              <ul className="space-y-0.5 text-blue-800 dark:text-blue-200">
                <li>Click <strong>Change interval</strong> on any service to switch between monthly, bi-monthly, quarterly, etc.</li>
                <li>Click <strong>Edit</strong> to update pricing, descriptions, or service duration.</li>
                <li>Use <strong>Add Specialty Service</strong> below to add things like scorpion treatment or rodent control separately.</li>
                <li>Residential and commercial services should be listed separately if pricing differs.</li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Standard services section */}
      {standardServices.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Shield className="size-4 text-green-600" />
            <h3 className="text-sm font-semibold">
              Standard Services{" "}
              <span className="font-normal text-muted-foreground">
                — included in general pest control
              </span>
            </h3>
          </div>
          {standardServices.map((service) => (
            <ServiceCard
              key={service.id}
              service={service}
              onEdit={openEditForm}
              onDelete={handleDelete}
              onChangeInterval={(s) => setIntervalPopup(s)}
              deleting={deleting}
              editDisabled={!!editingService}
            />
          ))}
        </div>
      )}

      {/* Specialty services section */}
      {specialtyServices.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Sparkles className="size-4 text-blue-600" />
            <h3 className="text-sm font-semibold">
              Specialty Services{" "}
              <span className="font-normal text-muted-foreground">
                — additional charge
              </span>
            </h3>
          </div>
          {specialtyServices.map((service) => (
            <ServiceCard
              key={service.id}
              service={service}
              onEdit={openEditForm}
              onDelete={handleDelete}
              onChangeInterval={(s) => setIntervalPopup(s)}
              deleting={deleting}
              editDisabled={!!editingService}
            />
          ))}
        </div>
      )}

      {/* Inline form for add/edit */}
      {editingService && (
        <Card>
          <CardHeader>
            <CardTitle>{isNew ? "Add Service" : "Edit Service"}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="service-name">Name</Label>
              <Input
                id="service-name"
                placeholder="e.g. General Pest Treatment"
                value={editingService.name}
                onChange={(e) => updateField("name", e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="service-desc">Description</Label>
              <Textarea
                id="service-desc"
                placeholder="Describe the service, what pests it covers, etc."
                value={editingService.description}
                onChange={(e) => updateField("description", e.target.value)}
                rows={3}
              />
            </div>

            <div className="space-y-2">
              <Label>Service Category</Label>
              <div className="flex gap-3">
                <label className="flex items-center gap-2 rounded-md border px-3 py-2 text-sm cursor-pointer has-[:checked]:border-green-600 has-[:checked]:bg-green-50">
                  <input
                    type="radio"
                    name="service-category"
                    checked={editingService.service_category === "standard"}
                    onChange={() =>
                      updateField("service_category", "standard")
                    }
                    className="size-4"
                  />
                  <Shield className="size-4 text-green-600" />
                  Standard
                </label>
                <label className="flex items-center gap-2 rounded-md border px-3 py-2 text-sm cursor-pointer has-[:checked]:border-blue-600 has-[:checked]:bg-blue-50">
                  <input
                    type="radio"
                    name="service-category"
                    checked={editingService.service_category === "specialty"}
                    onChange={() =>
                      updateField("service_category", "specialty")
                    }
                    className="size-4"
                  />
                  <Sparkles className="size-4 text-blue-600" />
                  Specialty
                </label>
              </div>
              <p className="text-xs text-muted-foreground">
                Standard services are part of your general pest control package
                (ants, spiders, cockroaches, etc.). Specialty services cost
                extra (bed bugs, termites, rodents, etc.).
              </p>
            </div>

            <Separator />

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="service-price">One-Time Price ($)</Label>
                <Input
                  id="service-price"
                  type="number"
                  min={0}
                  step={0.01}
                  value={editingService.base_price || ""}
                  onChange={(e) =>
                    updateField("base_price", parseFloat(e.target.value) || 0)
                  }
                />
                <p className="text-xs text-muted-foreground">
                  Initial treatment fee
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="recurring-price">Recurring Price ($)</Label>
                <Input
                  id="recurring-price"
                  type="number"
                  min={0}
                  step={0.01}
                  placeholder="Leave blank if N/A"
                  value={editingService.recurring_price ?? ""}
                  onChange={(e) =>
                    updateField(
                      "recurring_price",
                      e.target.value ? parseFloat(e.target.value) : null
                    )
                  }
                />
                <p className="text-xs text-muted-foreground">
                  Ongoing service fee per visit
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Duration</Label>
                <Select
                  value={String(editingService.duration_minutes)}
                  onValueChange={(val) =>
                    updateField("duration_minutes", parseInt(val ?? "60", 10))
                  }
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {DURATION_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <Separator />

            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <input
                  type="checkbox"
                  id="is-recurring"
                  checked={editingService.is_recurring}
                  onChange={(e) =>
                    updateField("is_recurring", e.target.checked)
                  }
                  className="size-4 rounded border-border"
                />
                <Label htmlFor="is-recurring">
                  This is a recurring service
                </Label>
              </div>

              {editingService.is_recurring && (
                <div className="space-y-2">
                  <Label>Recurring Interval</Label>
                  <Select
                    value={editingService.recurring_interval ?? "quarterly"}
                    onValueChange={(val) =>
                      updateField("recurring_interval", val)
                    }
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {RECURRING_INTERVALS.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">
                    When a recurring appointment is completed, the next one is
                    automatically scheduled at this interval.
                  </p>
                </div>
              )}
            </div>

            <Separator />

            <div className="space-y-3">
              <button
                type="button"
                className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
                onClick={() => setShowChemicals((v) => !v)}
              >
                {showChemicals ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
                Products &amp; Chemicals Used
                <span className="text-xs font-normal">(optional)</span>
              </button>
              {showChemicals && (
                <div className="space-y-3 pl-1">
                  <p className="text-xs text-muted-foreground">
                    Select common products or add your own. These will appear on invoices.
                  </p>

                  {(editingService.chemicals ?? []).map((chem, ci) => {
                    const isPreset = COMMON_CHEMICALS.some((cc) => cc.name === chem.name);
                    return (
                      <div key={ci} className="flex items-start gap-2 rounded-lg border p-2.5">
                        <div className="flex-1 space-y-2">
                          <div className="flex items-center gap-2">
                            {isPreset ? (
                              <span className="text-sm font-medium">{chem.name}</span>
                            ) : (
                              <Input
                                className="h-7 text-sm font-medium"
                                placeholder="Product name"
                                value={chem.name}
                                onChange={(e) => {
                                  const updated = [...(editingService.chemicals ?? [])];
                                  updated[ci] = { ...updated[ci], name: e.target.value };
                                  updateField("chemicals", updated);
                                }}
                              />
                            )}
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <Input
                              className="h-7 text-xs"
                              placeholder="Active ingredient"
                              value={chem.active_ingredient}
                              onChange={(e) => {
                                const updated = [...(editingService.chemicals ?? [])];
                                updated[ci] = { ...updated[ci], active_ingredient: e.target.value };
                                updateField("chemicals", updated);
                              }}
                            />
                            <Input
                              className="h-7 text-xs"
                              placeholder="EPA # (optional)"
                              value={chem.epa_number}
                              onChange={(e) => {
                                const updated = [...(editingService.chemicals ?? [])];
                                updated[ci] = { ...updated[ci], epa_number: e.target.value };
                                updateField("chemicals", updated);
                              }}
                            />
                          </div>
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="mt-0.5 size-7 shrink-0"
                          onClick={() => {
                            const updated = (editingService.chemicals ?? []).filter((_, i) => i !== ci);
                            updateField("chemicals", updated);
                          }}
                        >
                          <X className="size-3.5" />
                        </Button>
                      </div>
                    );
                  })}

                  <div className="flex gap-2">
                    <select
                      className="flex h-9 flex-1 rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring"
                      value=""
                      onChange={(e) => {
                        const preset = COMMON_CHEMICALS.find((c) => c.name === e.target.value);
                        if (!preset) return;
                        const existing = editingService.chemicals ?? [];
                        if (existing.some((c) => c.name === preset.name)) return;
                        updateField("chemicals", [...existing, { ...preset }]);
                      }}
                    >
                      <option value="">Select a product...</option>
                      {COMMON_CHEMICALS
                        .filter((cc) => !(editingService.chemicals ?? []).some((c) => c.name === cc.name))
                        .map((cc) => (
                          <option key={cc.name} value={cc.name}>{cc.name}</option>
                        ))}
                    </select>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="shrink-0"
                      onClick={() => {
                        const updated = [...(editingService.chemicals ?? []), { name: "", active_ingredient: "", epa_number: "" }];
                        updateField("chemicals", updated);
                      }}
                    >
                      Other
                    </Button>
                  </div>
                </div>
              )}
            </div>

            <Separator />

            <div className="space-y-3">
              <p className="text-sm font-medium">
                Price Modifiers (severity multipliers)
              </p>
              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="mod-low" className="text-xs">
                    Low
                  </Label>
                  <Input
                    id="mod-low"
                    type="number"
                    min={0}
                    step={0.1}
                    value={editingService.price_modifiers.severity_low}
                    onChange={(e) =>
                      updateModifier(
                        "severity_low",
                        parseFloat(e.target.value) || 1
                      )
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="mod-med" className="text-xs">
                    Medium
                  </Label>
                  <Input
                    id="mod-med"
                    type="number"
                    min={0}
                    step={0.1}
                    value={editingService.price_modifiers.severity_medium}
                    onChange={(e) =>
                      updateModifier(
                        "severity_medium",
                        parseFloat(e.target.value) || 1
                      )
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="mod-high" className="text-xs">
                    High
                  </Label>
                  <Input
                    id="mod-high"
                    type="number"
                    min={0}
                    step={0.1}
                    value={editingService.price_modifiers.severity_high}
                    onChange={(e) =>
                      updateModifier(
                        "severity_high",
                        parseFloat(e.target.value) || 1
                      )
                    }
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-2">
              <Button onClick={handleSave} disabled={saving}>
                {saving && <Loader2 className="mr-1.5 size-4 animate-spin" />}
                {isNew ? "Add Service" : "Save Changes"}
              </Button>
              <Button variant="ghost" onClick={cancelEdit} disabled={saving}>
                Cancel
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {!editingService && (
        <div className="flex gap-2">
          <Button variant="outline" onClick={openNewForm} className="flex-1">
            <Plus className="mr-1.5 size-4" />
            Add Service
          </Button>
          <Button variant="outline" onClick={openNewSpecialty} className="flex-1">
            <Sparkles className="mr-1.5 size-4 text-blue-600" />
            Add Specialty Service
          </Button>
        </div>
      )}

      {/* Interval change popup */}
      {intervalPopup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="w-full max-w-sm rounded-lg border bg-background p-6 shadow-lg">
            <h3 className="text-lg font-semibold">Change Billing Interval</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              {intervalPopup.name} &mdash; currently{" "}
              <strong>{intervalPopup.recurring_interval?.replace("_", "-") ?? "not set"}</strong>
            </p>
            <div className="mt-4 space-y-2">
              {RECURRING_INTERVALS.map((opt) => (
                <button
                  key={opt.value}
                  className={`flex w-full items-center justify-between rounded-md border px-4 py-3 text-sm transition-colors hover:bg-muted ${
                    intervalPopup.recurring_interval === opt.value
                      ? "border-primary bg-primary/5 font-medium"
                      : ""
                  }`}
                  disabled={intervalSaving}
                  onClick={() => handleChangeInterval(intervalPopup, opt.value)}
                >
                  <span>{opt.label}</span>
                  {intervalPopup.recurring_interval === opt.value && (
                    <Badge variant="secondary" className="text-xs">Current</Badge>
                  )}
                </button>
              ))}
            </div>
            <div className="mt-4 flex justify-end">
              <Button variant="ghost" size="sm" onClick={() => setIntervalPopup(null)} disabled={intervalSaving}>
                Cancel
              </Button>
            </div>
          </div>
        </div>
      )}

      {nextHref && (
        <div className="flex justify-end pt-4">
          <Button onClick={handleContinue} disabled={saving}>
            {saving && <Loader2 className="mr-1.5 size-4 animate-spin" />}
            Continue
          </Button>
        </div>
      )}
    </div>
  );
}

// -----------------------------------------------------------------------
// Service card sub-component
// -----------------------------------------------------------------------

function ServiceCard({
  service,
  onEdit,
  onDelete,
  onChangeInterval,
  deleting,
  editDisabled,
}: {
  service: Service;
  onEdit: (s: Service) => void;
  onDelete: (id: string) => void;
  onChangeInterval: (s: Service) => void;
  deleting: string | null;
  editDisabled: boolean;
}) {
  return (
    <Card size="sm">
      <CardContent className="px-4 py-3">
        <div className="flex items-center justify-between">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <p className="font-medium">{service.name}</p>
              {service.is_recurring && (
                <Badge variant="secondary" className="gap-1 text-xs">
                  <Repeat className="size-3" />
                  {service.recurring_interval?.replace("_", "-") ?? "recurring"}
                </Badge>
              )}
            </div>
            <div className="flex items-center gap-3 text-sm text-muted-foreground">
              <span>${service.base_price.toFixed(2)} one-time</span>
              {service.recurring_price != null && (
                <span>${service.recurring_price.toFixed(2)} recurring</span>
              )}
              <span>&middot; {service.duration_minutes} min</span>
            </div>
          </div>
          <Button
            variant="destructive"
            size="icon-xs"
            onClick={() => onDelete(service.id!)}
            disabled={deleting === service.id}
          >
            {deleting === service.id ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Trash2 className="size-3.5" />
            )}
          </Button>
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <Button
            variant="outline"
            size="sm"
            className="h-7 text-xs"
            onClick={() => onEdit(service)}
            disabled={editDisabled}
          >
            <Pencil className="mr-1 size-3" />
            Edit Service
          </Button>
          {service.is_recurring && (
            <Button
              variant="outline"
              size="sm"
              className="h-7 text-xs"
              onClick={() => onChangeInterval(service)}
              disabled={editDisabled}
            >
              <Calendar className="mr-1 size-3" />
              Change Interval
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
