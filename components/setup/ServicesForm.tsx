"use client";

import { useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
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
  Trash2,
  Loader2,
  Globe,
  Repeat,
  Shield,
  Sparkles,
  ChevronDown,
  ChevronRight,
  X,
  Check,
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
  pests_covered?: string[];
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
  { value: "30", label: "30 min" },
  { value: "60", label: "60 min" },
  { value: "90", label: "90 min" },
  { value: "120", label: "120 min" },
];

const RECURRING_INTERVALS = [
  { value: "monthly", label: "Monthly" },
  { value: "bi_monthly", label: "Bi-monthly (every 2 months)" },
  { value: "quarterly", label: "Quarterly (every 3 months)" },
  { value: "semi_annual", label: "Semi-annual (every 6 months)" },
  { value: "annual", label: "Annual" },
];

const INTERVAL_SHORT: Record<string, string> = {
  monthly: "Monthly",
  bi_monthly: "Bi-monthly",
  quarterly: "Quarterly",
  semi_annual: "Semi-annual",
  annual: "Annual",
};

function intervalLabel(val: string | null): string {
  if (!val) return "Recurring";
  return RECURRING_INTERVALS.find((i) => i.value === val)?.label ?? val;
}

function intervalShort(val: string | null): string {
  if (!val) return "Recurring";
  return INTERVAL_SHORT[val] ?? val;
}

const defaultModifiers = {
  severity_low: 1.0,
  severity_medium: 1.2,
  severity_high: 1.5,
};

const STANDARD_PESTS = [
  "ant", "cockroach", "spider", "cricket", "earwig", "fly",
  "silverfish", "centipede", "millipede", "general pest", "residential pest",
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
    pests_covered: [],
  };
}

/* ── Inline-editable Service Card ─────────────────────────────────── */

function ServiceCard({
  service,
  editing,
  draft,
  onStartEdit,
  onCancel,
  onSave,
  onDelete,
  onDraftChange,
  saving,
  deleting,
}: {
  service: Service;
  editing: boolean;
  draft: Service | null;
  onStartEdit: () => void;
  onCancel: () => void;
  onSave: () => void;
  onDelete: () => void;
  onDraftChange: (s: Service) => void;
  saving: boolean;
  deleting: boolean;
}) {
  const [showChemicals, setShowChemicals] = useState(false);
  const [pestInput, setPestInput] = useState("");

  function updateField<K extends keyof Service>(field: K, value: Service[K]) {
    if (draft) onDraftChange({ ...draft, [field]: value });
  }

  function updateModifier(key: keyof Service["price_modifiers"], value: number) {
    if (draft) onDraftChange({ ...draft, price_modifiers: { ...draft.price_modifiers, [key]: value } });
  }

  if (!editing) {
    return (
      <Card className="group">
        <CardContent className="px-4 py-3">
          <div className="flex items-start justify-between">
            <div
              className="min-w-0 flex-1 cursor-pointer"
              onClick={onStartEdit}
            >
              <div className="flex items-center gap-2">
                <p className="font-medium">{service.name}</p>
                {service.is_recurring && (
                  <Badge variant="secondary" className="gap-1 text-xs">
                    <Repeat className="size-3" />
                    {intervalShort(service.recurring_interval)}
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
              {service.description && (
                <p className="mt-1 text-xs text-muted-foreground line-clamp-1">{service.description}</p>
              )}
              {(service.pests_covered ?? []).length > 0 && (
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {service.pests_covered!.map((pest, i) => (
                    <span key={i} className="inline-flex rounded-full bg-green-100 px-2 py-0.5 text-[10px] font-medium text-green-800 dark:bg-green-900/30 dark:text-green-300">
                      {pest}
                    </span>
                  ))}
                </div>
              )}
            </div>
            <Button
              variant="destructive"
              size="icon-xs"
              onClick={onDelete}
              disabled={deleting}
              className="opacity-0 group-hover:opacity-100 transition-opacity"
            >
              {deleting ? <Loader2 className="size-3.5 animate-spin" /> : <Trash2 className="size-3.5" />}
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!draft) return null;

  return (
    <Card className="ring-1 ring-primary/30">
      <CardContent className="px-4 py-4 space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label className="text-xs">Name</Label>
            <Input
              value={draft.name}
              onChange={(e) => updateField("name", e.target.value)}
              autoFocus
            />
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <Label className="text-xs">Description</Label>
            <Textarea
              value={draft.description}
              onChange={(e) => updateField("description", e.target.value)}
              rows={2}
              className="resize-none"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs">Category</Label>
          <div className="flex gap-2">
            <button
              type="button"
              className={`flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
                draft.service_category === "standard"
                  ? "border-green-600 bg-green-50 text-green-800"
                  : "text-muted-foreground hover:text-foreground"
              }`}
              onClick={() => {
                if (draft) onDraftChange({ ...draft, service_category: "standard", is_recurring: true, recurring_interval: draft.recurring_interval ?? "quarterly" });
              }}
            >
              <Shield className="size-3.5" />Standard
            </button>
            <button
              type="button"
              className={`flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
                draft.service_category === "specialty"
                  ? "border-blue-600 bg-blue-50 text-blue-800"
                  : "text-muted-foreground hover:text-foreground"
              }`}
              onClick={() => updateField("service_category", "specialty")}
            >
              <Sparkles className="size-3.5" />Specialty
            </button>
          </div>
        </div>

        {draft.service_category === "standard" && (
          <div className="space-y-2">
            <Label className="text-xs">Pests Covered</Label>
            <p className="text-[11px] text-muted-foreground">What&apos;s included in this service? The AI will reference this when talking to customers.</p>
            <div className="flex flex-wrap gap-1.5">
              {(draft.pests_covered ?? []).map((pest, i) => (
                <span key={i} className="inline-flex items-center gap-1 rounded-full bg-green-100 px-2.5 py-1 text-xs font-medium text-green-800 dark:bg-green-900/30 dark:text-green-300">
                  {pest}
                  <button
                    type="button"
                    className="rounded-full hover:bg-red-200 hover:text-red-700"
                    onClick={() => updateField("pests_covered", (draft.pests_covered ?? []).filter((_, idx) => idx !== i))}
                  >
                    <X className="size-3" />
                  </button>
                </span>
              ))}
            </div>
            <div className="flex gap-1.5">
              <Input
                placeholder="e.g. scorpions, rodents, ants..."
                className="h-8 text-xs"
                value={pestInput}
                onChange={(e) => setPestInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && pestInput.trim()) {
                    e.preventDefault();
                    const items = pestInput.split(",").map((s) => s.trim()).filter(Boolean);
                    updateField("pests_covered", [...(draft.pests_covered ?? []), ...items]);
                    setPestInput("");
                  }
                }}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 text-xs shrink-0"
                onClick={() => {
                  if (pestInput.trim()) {
                    const items = pestInput.split(",").map((s) => s.trim()).filter(Boolean);
                    updateField("pests_covered", [...(draft.pests_covered ?? []), ...items]);
                    setPestInput("");
                  }
                }}
              >
                Add
              </Button>
            </div>
          </div>
        )}

        <Separator />

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label className="text-xs">One-Time Price ($)</Label>
            <Input
              type="number"
              min={0}
              step={0.01}
              value={draft.base_price || ""}
              onChange={(e) => updateField("base_price", parseFloat(e.target.value) || 0)}
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Recurring Price ($)</Label>
            <Input
              type="number"
              min={0}
              step={0.01}
              placeholder="N/A"
              value={draft.recurring_price ?? ""}
              onChange={(e) => updateField("recurring_price", e.target.value ? parseFloat(e.target.value) : null)}
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Duration</Label>
            <Select
              value={String(draft.duration_minutes)}
              onValueChange={(val) => updateField("duration_minutes", parseInt(val ?? "60", 10))}
            >
              <SelectTrigger className="w-full">
                <span className="truncate">{DURATION_OPTIONS.find((o) => o.value === String(draft.duration_minutes))?.label ?? `${draft.duration_minutes} min`}</span>
              </SelectTrigger>
              <SelectContent>
                {DURATION_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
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
              id={`recurring-${service.id ?? "new"}`}
              checked={draft.is_recurring}
              onChange={(e) => updateField("is_recurring", e.target.checked)}
              className="size-4 rounded border-border"
            />
            <Label htmlFor={`recurring-${service.id ?? "new"}`} className="text-sm">
              Recurring service
            </Label>
          </div>

          {draft.is_recurring && (
            <div className="space-y-1.5 pl-7">
              <Label className="text-xs">Interval</Label>
              <Select
                value={draft.recurring_interval ?? "quarterly"}
                onValueChange={(val) => updateField("recurring_interval", val)}
              >
                <SelectTrigger className="w-full">
                  <span className="truncate">{intervalLabel(draft.recurring_interval ?? "quarterly")}</span>
                </SelectTrigger>
                <SelectContent>
                  {RECURRING_INTERVALS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </div>

        <Separator />

        <button
          type="button"
          className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
          onClick={() => setShowChemicals((v) => !v)}
        >
          {showChemicals ? <ChevronDown className="size-3.5" /> : <ChevronRight className="size-3.5" />}
          Products &amp; Chemicals Used
          <span className="font-normal">(optional)</span>
        </button>
        {showChemicals && (
          <div className="space-y-3 pl-1">
            {(draft.chemicals ?? []).map((chem, ci) => {
              const isPreset = COMMON_CHEMICALS.some((cc) => cc.name === chem.name);
              return (
                <div key={ci} className="flex items-start gap-2 rounded-lg border p-2.5">
                  <div className="flex-1 space-y-2">
                    {isPreset ? (
                      <span className="text-sm font-medium">{chem.name}</span>
                    ) : (
                      <Input
                        className="h-7 text-sm font-medium"
                        placeholder="Product name"
                        value={chem.name}
                        onChange={(e) => {
                          const updated = [...(draft.chemicals ?? [])];
                          updated[ci] = { ...updated[ci], name: e.target.value };
                          updateField("chemicals", updated);
                        }}
                      />
                    )}
                    <div className="grid grid-cols-2 gap-2">
                      <Input
                        className="h-7 text-xs"
                        placeholder="Active ingredient"
                        value={chem.active_ingredient}
                        onChange={(e) => {
                          const updated = [...(draft.chemicals ?? [])];
                          updated[ci] = { ...updated[ci], active_ingredient: e.target.value };
                          updateField("chemicals", updated);
                        }}
                      />
                      <Input
                        className="h-7 text-xs"
                        placeholder="EPA # (optional)"
                        value={chem.epa_number}
                        onChange={(e) => {
                          const updated = [...(draft.chemicals ?? [])];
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
                      const updated = (draft.chemicals ?? []).filter((_, i) => i !== ci);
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
                  const existing = draft.chemicals ?? [];
                  if (existing.some((c) => c.name === preset.name)) return;
                  updateField("chemicals", [...existing, { ...preset }]);
                }}
              >
                <option value="">Select a product...</option>
                {COMMON_CHEMICALS
                  .filter((cc) => !(draft.chemicals ?? []).some((c) => c.name === cc.name))
                  .map((cc) => (<option key={cc.name} value={cc.name}>{cc.name}</option>))}
              </select>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="shrink-0"
                onClick={() => updateField("chemicals", [...(draft.chemicals ?? []), { name: "", active_ingredient: "", epa_number: "" }])}
              >
                Other
              </Button>
            </div>
          </div>
        )}

        <Separator />

        <div className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground">Price Modifiers (severity)</p>
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1">
              <Label className="text-[11px]">Low</Label>
              <Input
                type="number" min={0} step={0.1}
                value={draft.price_modifiers.severity_low}
                onChange={(e) => updateModifier("severity_low", parseFloat(e.target.value) || 1)}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-[11px]">Medium</Label>
              <Input
                type="number" min={0} step={0.1}
                value={draft.price_modifiers.severity_medium}
                onChange={(e) => updateModifier("severity_medium", parseFloat(e.target.value) || 1)}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-[11px]">High</Label>
              <Input
                type="number" min={0} step={0.1}
                value={draft.price_modifiers.severity_high}
                onChange={(e) => updateModifier("severity_high", parseFloat(e.target.value) || 1)}
              />
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 pt-1">
          <Button size="sm" onClick={onSave} disabled={saving} className="gap-1.5">
            {saving ? <Loader2 className="size-3.5 animate-spin" /> : <Check className="size-3.5" />}
            Save
          </Button>
          <Button variant="ghost" size="sm" onClick={onCancel} disabled={saving}>Cancel</Button>
          <div className="flex-1" />
          <Button
            variant="ghost"
            size="sm"
            className="text-red-600 hover:text-red-700 hover:bg-red-50"
            onClick={onDelete}
            disabled={deleting}
          >
            {deleting ? <Loader2 className="mr-1 size-3.5 animate-spin" /> : <Trash2 className="mr-1 size-3.5" />}
            Delete
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

/* ── Main Form ────────────────────────────────────────────────────── */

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
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Service | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);
  const [websiteUrl, setWebsiteUrl] = useState(initialWebsiteUrl ?? "");
  const [scraping, setScraping] = useState(false);
  const [scrapedServices, setScrapedServices] = useState<ScrapedService[] | null>(null);
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [expandedCards, setExpandedCards] = useState<Set<number>>(new Set());
  const [newPestInput, setNewPestInput] = useState("");

  function startEdit(service: Service) {
    const raw = service as Service & { price_modifier_json?: Record<string, number>; chemicals_json?: Chemical[] };
    setEditingId(service.id ?? null);
    setDraft({
      ...service,
      price_modifiers: service.price_modifiers ?? raw.price_modifier_json as Service["price_modifiers"] ?? { ...defaultModifiers },
      service_category: service.service_category ?? "specialty",
      recurring_price: service.recurring_price ?? null,
      chemicals: service.chemicals ?? raw.chemicals_json ?? [],
    });
    setIsNew(false);
  }

  function startNew(category: "standard" | "specialty" = "specialty") {
    const s = emptyService(companyId);
    s.service_category = category;
    if (category === "standard") s.is_recurring = true;
    setEditingId("__new__");
    setDraft(s);
    setIsNew(true);
  }

  function cancelEdit() {
    setEditingId(null);
    setDraft(null);
    setIsNew(false);
  }

  const handleSave = useCallback(async () => {
    if (!draft) return;
    if (!draft.name.trim()) { toast.error("Service name is required"); return; }

    setSaving(true);
    try {
      const payload = {
        company_id: companyId,
        name: draft.name.trim(),
        description: draft.description.trim(),
        base_price: draft.base_price,
        recurring_price: draft.recurring_price,
        duration_minutes: draft.duration_minutes,
        is_recurring: draft.is_recurring,
        recurring_interval: draft.is_recurring ? draft.recurring_interval : null,
        service_category: draft.service_category,
        price_modifier_json: draft.price_modifiers,
        chemicals_json: (draft.chemicals ?? []).filter((c) => c.name.trim()),
        pests_covered: draft.pests_covered ?? [],
      };

      if (isNew) {
        const { data, error } = await supabase.from("services").insert(payload).select().single();
        if (error) throw error;
        setServices((prev) => [...prev, data as Service]);
        toast.success("Service added");
      } else {
        const { data, error } = await supabase.from("services").update(payload).eq("id", draft.id!).select().single();
        if (error) throw error;
        setServices((prev) => prev.map((s) => (s.id === draft.id ? (data as Service) : s)));
        toast.success("Service updated");
      }

      cancelEdit();
      onSave?.();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save service");
    } finally {
      setSaving(false);
    }
  }, [draft, isNew, companyId, supabase, onSave]);

  const handleDelete = useCallback(async (id: string) => {
    setDeleting(id);
    try {
      const { error } = await supabase.from("services").delete().eq("id", id);
      if (error) throw error;
      setServices((prev) => prev.filter((s) => s.id !== id));
      if (editingId === id) cancelEdit();
      toast.success("Service deleted");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete service");
    } finally {
      setDeleting(null);
    }
  }, [supabase, editingId]);

  // ── Website scraping ──────────────────────────────────────────────

  const handleScrape = useCallback(async () => {
    if (!websiteUrl.trim()) { toast.error("Enter your website URL"); return; }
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
      if (!res.ok) { toast.error(data.error ?? "Failed to scan website"); return; }
      if (!data.services?.length) { toast.error("No services found on the website"); return; }

      const enriched: ScrapedService[] = data.services.map(
        (s: {
          name: string; description: string; base_price: number;
          recurring_price?: number | null; duration_minutes: number;
          price_estimated: boolean; service_category?: string; pests_covered?: string[];
        }) => {
          const category =
            s.service_category === "standard" || isStandardPest(s.name) ? "standard" as const : "specialty" as const;
          const recurringPrice = s.recurring_price ?? (category === "standard" ? Math.round(s.base_price * 0.5) : null);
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
      if (data.logo_url) {
        setLogoUrl(data.logo_url);
        toast.success(`Found ${enriched.length} services + company logo`);
      } else {
        toast.success(`Found ${enriched.length} services`);
      }
    } catch {
      toast.error("Failed to connect to website");
    } finally {
      setScraping(false);
    }
  }, [websiteUrl, companyId]);

  const updateScraped = useCallback((index: number, updates: Partial<ScrapedService>) => {
    setScrapedServices((prev) => prev?.map((s, i) => (i === index ? { ...s, ...updates } : s)) ?? null);
  }, []);

  const removeScraped = useCallback((index: number) => {
    setScrapedServices((prev) => prev?.filter((_, i) => i !== index) ?? null);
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
      const { data, error } = await supabase.from("services").insert(rows).select();
      if (error) throw error;
      setServices((prev) => [...prev, ...(data as Service[])]);
      setScrapedServices(null);
      toast.success(`Imported ${data.length} services`);
      onSave?.();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to import services");
    } finally {
      setSaving(false);
    }
  }, [scrapedServices, companyId, supabase, onSave]);

  const handleContinue = useCallback(async () => {
    if (scrapedServices?.length) await importScrapedServices();
    if (nextHref) router.push(nextHref);
  }, [scrapedServices, importScrapedServices, nextHref, router]);

  // ── Render ────────────────────────────────────────────────────────

  const standardServices = services.filter((s) => s.service_category === "standard");
  const specialtyServices = services.filter((s) => s.service_category !== "standard");

  return (
    <div className="space-y-4">
      {/* Website import */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Globe className="size-4" />Import from your website
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Enter your website URL and we&apos;ll scan it to find your services and pricing automatically.
          </p>
          <div className="flex gap-2">
            <Input
              placeholder="e.g. abbottpest.com"
              value={websiteUrl}
              onChange={(e) => setWebsiteUrl(e.target.value)}
              disabled={scraping}
            />
            <Button onClick={handleScrape} disabled={scraping}>
              {scraping ? (<><Loader2 className="mr-1.5 size-4 animate-spin" />Scanning...</>) : "Scan"}
            </Button>
          </div>

          {logoUrl && (
            <div className="flex items-center gap-3 rounded-md border bg-muted/30 p-3">
              <div className="flex size-12 items-center justify-center rounded-lg bg-black p-1.5">
                <img src={logoUrl} alt="Company logo" className="max-h-full max-w-full object-contain" />
              </div>
              <div>
                <p className="text-sm font-medium">Logo found</p>
                <p className="text-xs text-muted-foreground">Saved to your company profile. Will appear on invoices and emails.</p>
              </div>
            </div>
          )}

          {scrapedServices && scrapedServices.length > 0 && (
            <div className="space-y-3 rounded-md border p-4">
              <p className="text-sm font-medium">Found {scrapedServices.length} services — adjust before importing:</p>
              <div className="space-y-3">
                {scrapedServices.map((s, i) => (
                  <div key={i} className="space-y-2 rounded-md border bg-muted/30 p-3">
                    <div className="flex items-start justify-between gap-2">
                      <Input value={s.name} onChange={(e) => updateScraped(i, { name: e.target.value })} className="font-medium" />
                      <Button variant="ghost" size="icon-xs" onClick={() => removeScraped(i)} className="shrink-0"><Trash2 className="size-3.5" /></Button>
                    </div>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      <div className="space-y-1">
                        <Label className="text-xs">One-time price</Label>
                        <Input type="number" min={0} step={0.01} value={s.base_price || ""} onChange={(e) => updateScraped(i, { base_price: parseFloat(e.target.value) || 0 })} />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Recurring price</Label>
                        <Input type="number" min={0} step={0.01} placeholder="—" value={s.recurring_price ?? ""} onChange={(e) => updateScraped(i, { recurring_price: e.target.value ? parseFloat(e.target.value) : null })} />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Duration</Label>
                        <select className="h-9 w-full rounded-md border bg-background px-2 text-sm" value={s.duration_minutes} onChange={(e) => updateScraped(i, { duration_minutes: parseInt(e.target.value) })}>
                          {DURATION_OPTIONS.map((o) => (<option key={o.value} value={o.value}>{o.label}</option>))}
                        </select>
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Category</Label>
                        <select className="h-9 w-full rounded-md border bg-background px-2 text-sm" value={s.service_category} onChange={(e) => updateScraped(i, { service_category: e.target.value as "standard" | "specialty", is_recurring: e.target.value === "standard" ? true : s.is_recurring })}>
                          <option value="standard">Standard</option>
                          <option value="specialty">Specialty</option>
                        </select>
                      </div>
                    </div>
                    {s.price_estimated && <p className="text-xs text-amber-600">Price estimated — adjust to your actual rate</p>}
                    {s.pests_covered.length > 0 && (
                      <div className="space-y-2">
                        <button type="button" className="flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground" onClick={() => { setExpandedCards((prev) => { const next = new Set(prev); if (next.has(i)) next.delete(i); else next.add(i); return next; }); }}>
                          {expandedCards.has(i) ? <ChevronDown className="size-3.5" /> : <ChevronRight className="size-3.5" />}
                          {s.pests_covered.length} pests covered — click to edit
                        </button>
                        {expandedCards.has(i) && (
                          <div className="space-y-2 rounded-md border bg-background p-2">
                            <div className="flex flex-wrap gap-1.5">
                              {s.pests_covered.map((pest, pi) => (
                                <span key={pi} className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-xs font-medium">
                                  {pest}
                                  <button type="button" className="rounded-full hover:bg-destructive/20 hover:text-destructive" onClick={() => {
                                    const updated = s.pests_covered.filter((_, idx) => idx !== pi);
                                    updateScraped(i, { pests_covered: updated, description: `Covers: ${updated.join(", ")}` });
                                  }}><X className="size-3" /></button>
                                </span>
                              ))}
                            </div>
                            <div className="flex gap-1.5">
                              <Input
                                placeholder="Add a pest..." className="h-7 text-xs"
                                value={expandedCards.has(i) ? newPestInput : ""}
                                onChange={(e) => setNewPestInput(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter" && newPestInput.trim()) {
                                    e.preventDefault();
                                    const updated = [...s.pests_covered, newPestInput.trim()];
                                    updateScraped(i, { pests_covered: updated, description: `Covers: ${updated.join(", ")}` });
                                    setNewPestInput("");
                                  }
                                }}
                              />
                              <Button type="button" size="sm" variant="outline" className="h-7 text-xs" onClick={() => {
                                if (newPestInput.trim()) {
                                  const updated = [...s.pests_covered, newPestInput.trim()];
                                  updateScraped(i, { pests_covered: updated, description: `Covers: ${updated.join(", ")}` });
                                  setNewPestInput("");
                                }
                              }}>Add</Button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
              <div className="flex gap-2 pt-1">
                <Button size="sm" onClick={importScrapedServices} disabled={saving}>
                  {saving && <Loader2 className="mr-1.5 size-4 animate-spin" />}
                  Import {scrapedServices.length} Services
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setScrapedServices(null)}>Dismiss</Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {services.length > 0 && !editingId && (
        <div className="rounded-lg border border-blue-200 bg-blue-50 p-4 dark:border-blue-900 dark:bg-blue-950/30">
          <div className="flex gap-3">
            <Info className="mt-0.5 size-4 shrink-0 text-blue-600" />
            <p className="text-sm text-blue-800 dark:text-blue-200">
              Click any service to edit it inline. Use the buttons below to add new services.
            </p>
          </div>
        </div>
      )}

      {/* Standard services */}
      {standardServices.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Shield className="size-4 text-green-600" />
            <h3 className="text-sm font-semibold">
              Standard Services <span className="font-normal text-muted-foreground">— included in general pest control</span>
            </h3>
          </div>
          {standardServices.map((service) => (
            <ServiceCard
              key={service.id}
              service={service}
              editing={editingId === service.id}
              draft={editingId === service.id ? draft : null}
              onStartEdit={() => startEdit(service)}
              onCancel={cancelEdit}
              onSave={handleSave}
              onDelete={() => setDeleteTarget({ id: service.id!, name: service.name })}
              onDraftChange={setDraft}
              saving={saving}
              deleting={deleting === service.id}
            />
          ))}
        </div>
      )}

      {/* Specialty services */}
      {specialtyServices.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Sparkles className="size-4 text-blue-600" />
            <h3 className="text-sm font-semibold">
              Specialty Services <span className="font-normal text-muted-foreground">— additional charge</span>
            </h3>
          </div>
          {specialtyServices.map((service) => (
            <ServiceCard
              key={service.id}
              service={service}
              editing={editingId === service.id}
              draft={editingId === service.id ? draft : null}
              onStartEdit={() => startEdit(service)}
              onCancel={cancelEdit}
              onSave={handleSave}
              onDelete={() => setDeleteTarget({ id: service.id!, name: service.name })}
              onDraftChange={setDraft}
              saving={saving}
              deleting={deleting === service.id}
            />
          ))}
        </div>
      )}

      {/* New service form (inline at bottom) */}
      {editingId === "__new__" && draft && (
        <ServiceCard
          service={draft}
          editing={true}
          draft={draft}
          onStartEdit={() => {}}
          onCancel={cancelEdit}
          onSave={handleSave}
          onDelete={cancelEdit}
          onDraftChange={setDraft}
          saving={saving}
          deleting={false}
        />
      )}

      {!editingId && (
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => startNew("standard")} className="flex-1">
            <Plus className="mr-1.5 size-4" />Add Service
          </Button>
          <Button variant="outline" onClick={() => startNew("specialty")} className="flex-1">
            <Sparkles className="mr-1.5 size-4 text-blue-600" />Add Specialty Service
          </Button>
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

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete service?"
        description={<>This removes <span className="font-medium text-foreground">{deleteTarget?.name}</span> from your service list. This cannot be undone.</>}
        confirmLabel="Delete service"
        busyLabel="Deleting..."
        onConfirm={async () => {
          if (!deleteTarget) return;
          await handleDelete(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}
