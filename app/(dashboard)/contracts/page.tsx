"use client";

import { useState, useEffect, useRef, useMemo } from "react";
import {
  Plus,
  Trash2,
  FileText,
  Loader2,
  Pencil,
  ArrowLeft,
  Eye,
  Copy,
  Check,
  Search,
  Sparkles,
  Wand2,
  Bug,
  TreePine,
  Building2,
  SprayCan,
  Squirrel,
  ClipboardCheck,
  Send,
  CheckCircle2,
  type LucideIcon,
} from "lucide-react";

const TEMPLATE_ICONS: Record<string, LucideIcon> = {
  bug: Bug,
  "tree-pine": TreePine,
  building: Building2,
  "spray-can": SprayCan,
  squirrel: Squirrel,
  "clipboard-check": ClipboardCheck,
};
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { createClient } from "@/lib/supabase/client";
import { SafeHtml } from "@/components/safe-html";
import {
  STARTER_TEMPLATES,
  type StarterTemplate,
} from "@/lib/starter-contracts";

const VARIABLE_GROUPS = [
  {
    label: "Customer",
    vars: [
      "customer_name",
      "customer_first_name",
      "customer_last_name",
      "customer_address",
      "customer_phone",
      "customer_email",
    ],
  },
  {
    label: "Company",
    vars: ["company_name", "company_phone", "company_email", "company_address"],
  },
  {
    label: "Service",
    vars: ["service_name", "service_price", "service_interval"],
  },
  {
    label: "Dates",
    vars: ["start_date", "end_date", "today_date"],
  },
];

function varLabel(name: string): string {
  return name
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

function renderPreview(
  template: string,
  autoFillVars?: Record<string, string> | null
): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_match, key) => {
    if (autoFillVars && autoFillVars[key]) {
      return `<span style="color:#16a34a;font-weight:500">${autoFillVars[key]}</span>`;
    }
    const label = varLabel(key);
    return `<span style="border-bottom:2px solid #3b82f6;color:#3b82f6;padding:0 2px;font-weight:500">${label}</span>`;
  });
}

interface CompanyInfo {
  name: string;
  phone: string;
  email: string;
  address_line1: string;
  address_city: string;
  address_state: string;
  address_zip: string;
}

interface Template {
  id: string;
  name: string;
  body_template: string;
  variables: string[];
  is_default: boolean;
  active: boolean;
}

interface CustomerRecord {
  id: string;
  first_name: string;
  last_name: string;
  email: string | null;
  phone: string | null;
  address_line1: string;
  address_city: string;
  address_state: string;
  address_zip: string;
}

type View = "list" | "edit" | "preview-starter";

const CATEGORIES = [
  "All",
  "Residential",
  "Commercial",
  "Specialty",
  "Seasonal",
];

export default function ContractsPage() {
  const [templates, setTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [view, setView] = useState<View>("list");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [bodyTemplate, setBodyTemplate] = useState("");
  const [previewMode, setPreviewMode] = useState(false);
  const [autoFilled, setAutoFilled] = useState(false);
  const [companyInfo, setCompanyInfo] = useState<CompanyInfo | null>(null);
  const [previewStarter, setPreviewStarter] = useState<StarterTemplate | null>(
    null
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerRecord | null>(null);
  const [customerSearch, setCustomerSearch] = useState("");
  const [sending, setSending] = useState(false);
  const [sendResult, setSendResult] = useState<{
    sent: boolean;
    method?: string;
    error?: string;
  } | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    fetch("/api/contract-templates")
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) setTemplates(data);
      })
      .finally(() => setLoading(false));

    const supabase = createClient();
    supabase.auth.getUser().then(async ({ data: { user } }) => {
      if (!user) return;
      const { data: company } = await supabase
        .from("companies")
        .select(
          "name, phone, email, address_line1, address_city, address_state, address_zip"
        )
        .eq("user_id", user.id)
        .single();
      if (company) setCompanyInfo(company);
    });

    fetch("/api/customers")
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) setCustomers(data);
      });
  }, []);

  const autoFillVars = useMemo(() => {
    if (!autoFilled && !selectedCustomer) return null;
    const today = new Date();
    const vars: Record<string, string> = {
      today_date: today.toLocaleDateString("en-US", {
        month: "long",
        day: "numeric",
        year: "numeric",
      }),
      start_date: today.toISOString().split("T")[0],
    };
    if (companyInfo) {
      vars.company_name = companyInfo.name || "";
      vars.company_phone = companyInfo.phone || "";
      vars.company_email = companyInfo.email || "";
      vars.company_address = [
        companyInfo.address_line1,
        companyInfo.address_city,
        companyInfo.address_state,
        companyInfo.address_zip,
      ]
        .filter(Boolean)
        .join(", ");
    }
    if (selectedCustomer) {
      vars.customer_name =
        `${selectedCustomer.first_name} ${selectedCustomer.last_name}`.trim();
      vars.customer_first_name = selectedCustomer.first_name || "";
      vars.customer_last_name = selectedCustomer.last_name || "";
      vars.customer_address = [
        selectedCustomer.address_line1,
        selectedCustomer.address_city,
        selectedCustomer.address_state,
        selectedCustomer.address_zip,
      ]
        .filter(Boolean)
        .join(", ");
      vars.customer_phone = selectedCustomer.phone || "";
      vars.customer_email = selectedCustomer.email || "";
    }
    return vars;
  }, [autoFilled, companyInfo, selectedCustomer]);

  function openNew() {
    setEditingId(null);
    setName("");
    setBodyTemplate("");
    setPreviewMode(false);
    setAutoFilled(false);
    setSelectedCustomer(null);
    setCustomerSearch("");
    setSendResult(null);
    setView("edit");
  }

  function openEdit(t: Template) {
    setEditingId(t.id);
    setName(t.name);
    setBodyTemplate(t.body_template);
    setPreviewMode(true);
    setAutoFilled(false);
    setSelectedCustomer(null);
    setCustomerSearch("");
    setSendResult(null);
    setView("edit");
  }

  function useStarter(starter: StarterTemplate) {
    setEditingId(null);
    setName(starter.name);
    setBodyTemplate(starter.body);
    setPreviewMode(true);
    setAutoFilled(false);
    setPreviewStarter(null);
    setView("edit");
  }

  function insertVariable(varName: string) {
    const ta = textareaRef.current;
    if (!ta) return;
    const start = ta.selectionStart;
    const end = ta.selectionEnd;
    const insert = `{{${varName}}}`;
    const newText =
      bodyTemplate.substring(0, start) + insert + bodyTemplate.substring(end);
    setBodyTemplate(newText);
    setTimeout(() => {
      ta.focus();
      ta.setSelectionRange(start + insert.length, start + insert.length);
    }, 0);
  }

  async function saveTemplate() {
    if (!name.trim()) return;
    setSaving(true);
    setSaveError(null);
    try {
      if (editingId) {
        const res = await fetch(`/api/contract-templates/${editingId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name, body_template: bodyTemplate }),
        });
        if (res.ok) {
          const updated = await res.json();
          setTemplates((prev) =>
            prev.map((t) => (t.id === editingId ? updated : t))
          );
          setAutoFilled(false);
          setView("list");
        } else {
          const err = await res.json().catch(() => null);
          setSaveError(err?.error || "Failed to save. Please try again.");
        }
      } else {
        const res = await fetch("/api/contract-templates", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name, body_template: bodyTemplate }),
        });
        if (res.ok) {
          const created = await res.json();
          setTemplates((prev) =>
            [...prev, created].sort((a, b) => a.name.localeCompare(b.name))
          );
          setAutoFilled(false);
          setView("list");
        } else {
          const err = await res.json().catch(() => null);
          setSaveError(err?.error || "Failed to save. Please try again.");
        }
      }
    } catch {
      setSaveError("Something went wrong. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  }

  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);

  async function deleteTemplate(id: string) {
    const res = await fetch(`/api/contract-templates/${id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setTemplates((prev) => prev.filter((t) => t.id !== id));
    }
  }

  async function handleSendToCustomer() {
    if (!selectedCustomer || !editingId) return;
    setSending(true);
    setSendResult(null);
    try {
      const res = await fetch("/api/service-agreements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          template_id: editingId,
          customer_id: selectedCustomer.id,
          send: true,
        }),
      });
      const data = await res.json();
      if (res.ok && data.method) {
        setSendResult({ sent: true, method: data.method });
      } else {
        setSendResult({ sent: false, error: data.error || "Failed to send" });
      }
    } catch {
      setSendResult({ sent: false, error: "Something went wrong" });
    } finally {
      setSending(false);
    }
  }

  const previewHtml = useMemo(
    () => renderPreview(bodyTemplate, autoFillVars),
    [bodyTemplate, autoFillVars]
  );

  const filteredCustomers = useMemo(() => {
    if (!customerSearch) return [];
    const q = customerSearch.toLowerCase();
    return customers
      .filter(
        (c) =>
          `${c.first_name} ${c.last_name}`.toLowerCase().includes(q) ||
          (c.email && c.email.toLowerCase().includes(q)) ||
          (c.phone && c.phone.includes(q))
      )
      .slice(0, 8);
  }, [customers, customerSearch]);

  const filteredStarters = STARTER_TEMPLATES.filter((s) => {
    const matchesSearch =
      !searchQuery ||
      s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.description.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory =
      selectedCategory === "All" || s.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const existingTemplateNames = new Set(
    templates.map((t) => t.name.toLowerCase())
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  // ─── Starter template preview ──────────────────────────────
  if (view === "preview-starter" && previewStarter) {
    const starterPreviewHtml = renderPreview(previewStarter.body, autoFillVars);
    const vars = Array.from(previewStarter.body.matchAll(/\{\{(\w+)\}\}/g))
      .map((m) => m[1])
      .filter((v, i, arr) => arr.indexOf(v) === i);

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setPreviewStarter(null);
              setAutoFilled(false);
              setView("list");
            }}
          >
            <ArrowLeft className="mr-1 size-4" /> Back
          </Button>
          <div className="min-w-0 flex-1 basis-48">
            <h1 className="text-2xl font-semibold tracking-tight">{previewStarter.name}</h1>
            <p className="text-sm text-muted-foreground">
              {previewStarter.description}
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setAutoFilled(!autoFilled)}
            disabled={!companyInfo}
          >
            <Wand2 className="mr-1.5 size-4" />
            {autoFilled ? "Show Fields" : "Auto Fill"}
          </Button>
          <Button onClick={() => useStarter(previewStarter)}>
            <Pencil className="mr-2 size-4" />
            Customize
          </Button>
        </div>

        <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                <CardTitle className="text-sm">Contract Preview</CardTitle>
                <span className="text-xs text-muted-foreground">
                  {autoFilled ? (
                    <>
                      <span className="font-medium text-green-600">Green</span>{" "}
                      = your company info &middot;{" "}
                      <span className="font-medium text-blue-500">Blue</span> =
                      filled per customer
                    </>
                  ) : (
                    <>
                      Fields shown in{" "}
                      <span className="font-medium text-blue-500">blue</span>{" "}
                      are auto-filled per customer
                    </>
                  )}
                </span>
              </div>
            </CardHeader>
            <CardContent>
              <SafeHtml
                html={starterPreviewHtml}
                className="prose prose-sm max-w-none whitespace-pre-wrap text-sm leading-relaxed wrap-anywhere"
              />
            </CardContent>
          </Card>

          <div className="space-y-4">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm">Template Info</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div>
                  <span className="text-muted-foreground">Category</span>
                  <p className="font-medium">{previewStarter.category}</p>
                </div>
                <div>
                  <span className="text-muted-foreground">
                    Auto-Fill Fields
                  </span>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {vars.map((v) => (
                      <Badge
                        key={v}
                        variant="secondary"
                        className="text-[10px]"
                      >
                        {varLabel(v)}
                      </Badge>
                    ))}
                  </div>
                </div>
                <div>
                  <span className="text-muted-foreground">Sections</span>
                  <p className="font-medium">
                    {
                      previewStarter.body
                        .split("\n")
                        .filter((l) => /^\d+\.\s/.test(l)).length
                    }{" "}
                    numbered sections
                  </p>
                </div>
              </CardContent>
            </Card>

            <Button
              className="w-full"
              onClick={() => useStarter(previewStarter)}
            >
              <Pencil className="mr-2 size-4" />
              Customize This Template
            </Button>
            <p className="text-center text-xs text-muted-foreground">
              Creates an editable copy you can make your own
            </p>
          </div>
        </div>
      </div>
    );
  }

  // ─── Editor view ───────────────────────────────────────────
  if (view === "edit") {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setAutoFilled(false);
              setSelectedCustomer(null);
              setCustomerSearch("");
              setSendResult(null);
              setView("list");
            }}
          >
            <ArrowLeft className="mr-1 size-4" /> Back
          </Button>
          <h1 className="flex-1 text-2xl font-semibold tracking-tight">
            {editingId ? "Edit Template" : "New Contract Template"}
          </h1>
        </div>

        <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="space-y-4">
            <div>
              <Label>Template Name</Label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="General Pest Control Agreement"
                className="mt-1"
              />
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <Label>Contract Body</Label>
                <div className="flex gap-1">
                  <Button
                    size="sm"
                    variant={previewMode ? "outline" : "default"}
                    onClick={() => setPreviewMode(false)}
                  >
                    <Pencil className="mr-1 size-3" /> Edit
                  </Button>
                  <Button
                    size="sm"
                    variant={previewMode ? "default" : "outline"}
                    onClick={() => setPreviewMode(true)}
                  >
                    <Eye className="mr-1 size-3" /> Preview
                  </Button>
                  {previewMode && (
                    <Button
                      size="sm"
                      variant={autoFilled ? "default" : "outline"}
                      onClick={() => setAutoFilled(!autoFilled)}
                      disabled={!companyInfo}
                    >
                      <Wand2 className="mr-1 size-3" /> Auto Fill
                    </Button>
                  )}
                </div>
              </div>

              {previewMode ? (
                <Card>
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-sm">
                        Document Preview
                      </CardTitle>
                      <span className="text-xs text-muted-foreground">
                        {autoFilled ? (
                          <>
                            <span className="font-medium text-green-600">
                              Green
                            </span>{" "}
                            = your info &middot;{" "}
                            <span className="font-medium text-blue-500">
                              Blue
                            </span>{" "}
                            = filled per customer
                          </>
                        ) : (
                          <>
                            <span className="font-medium text-blue-500">
                              Blue
                            </span>{" "}
                            fields are auto-filled per customer
                          </>
                        )}
                      </span>
                    </div>
                  </CardHeader>
                  <CardContent>
                    {bodyTemplate ? (
                      <SafeHtml
                        html={previewHtml}
                        className="prose prose-sm max-w-none whitespace-pre-wrap text-sm leading-relaxed wrap-anywhere"
                      />
                    ) : (
                      <p className="py-8 text-center text-sm text-muted-foreground">
                        Switch to Edit to start writing, or go back and choose a
                        starter template.
                      </p>
                    )}
                  </CardContent>
                </Card>
              ) : (
                <Textarea
                  ref={textareaRef}
                  value={bodyTemplate}
                  onChange={(e) => setBodyTemplate(e.target.value)}
                  rows={30}
                  className="mt-1 font-mono text-sm"
                  placeholder="Start typing your contract, or go back and choose a starter template..."
                />
              )}
            </div>

            {saveError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {saveError}
              </div>
            )}

            <div className="flex gap-2">
              <Button onClick={saveTemplate} disabled={saving || !name.trim()}>
                {saving ? (
                  <Loader2 className="mr-1.5 size-4 animate-spin" />
                ) : null}
                {saving
                  ? "Saving..."
                  : editingId
                    ? "Save Changes"
                    : "Create Template"}
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setAutoFilled(false);
                  setSaveError(null);
                  setSelectedCustomer(null);
                  setCustomerSearch("");
                  setSendResult(null);
                  setView("list");
                }}
              >
                Cancel
              </Button>
            </div>
          </div>

          <div className="space-y-4">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm">Auto-Fill Fields</CardTitle>
                <p className="text-xs text-muted-foreground">
                  {previewMode
                    ? "Switch to Edit to insert fields. These are automatically filled in when you send an agreement."
                    : "Click to insert at cursor. These are automatically filled in when you send an agreement to a customer."}
                </p>
              </CardHeader>
              <CardContent className="space-y-3">
                {VARIABLE_GROUPS.map((group) => (
                  <div key={group.label}>
                    <span className="text-xs font-medium text-muted-foreground">
                      {group.label}
                    </span>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {group.vars.map((v) => (
                        <Badge
                          key={v}
                          variant="secondary"
                          className={`text-[10px] ${
                            previewMode
                              ? "opacity-50"
                              : "cursor-pointer hover:bg-primary/10"
                          }`}
                          onClick={
                            previewMode ? undefined : () => insertVariable(v)
                          }
                        >
                          {varLabel(v)}
                        </Badge>
                      ))}
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            {!previewMode && (
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm">Tips</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-xs text-muted-foreground">
                  <p>
                    Use {"{{field_name}}"} to add auto-fill fields. Or click the
                    badges above to insert them at your cursor.
                  </p>
                  <p>
                    Switch to Preview and click Auto Fill to see how the finished
                    contract looks with your company info.
                  </p>
                  <p>
                    Customers receive a link to review and sign electronically.
                  </p>
                </CardContent>
              </Card>
            )}

            {editingId && (
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2 text-sm">
                    <Send className="size-4" />
                    Send to Customer
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {sendResult?.sent ? (
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 text-green-600">
                        <CheckCircle2 className="size-4" />
                        <span className="text-sm font-medium">
                          Agreement Sent
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Sent to {selectedCustomer?.first_name}{" "}
                        {selectedCustomer?.last_name} via{" "}
                        {sendResult.method === "both"
                          ? "text and email"
                          : sendResult.method === "sms"
                            ? "text message"
                            : "email"}
                      </p>
                      <Button
                        size="sm"
                        variant="outline"
                        className="w-full"
                        onClick={() => {
                          setSendResult(null);
                          setSelectedCustomer(null);
                          setCustomerSearch("");
                        }}
                      >
                        Send to Another
                      </Button>
                    </div>
                  ) : selectedCustomer ? (
                    <div className="space-y-3">
                      <div className="space-y-1 rounded-lg border p-3">
                        <div className="flex items-center justify-between">
                          <p className="text-sm font-medium">
                            {selectedCustomer.first_name}{" "}
                            {selectedCustomer.last_name}
                          </p>
                          <button
                            className="text-xs text-muted-foreground hover:text-foreground"
                            onClick={() => {
                              setSelectedCustomer(null);
                              setCustomerSearch("");
                              setSendResult(null);
                            }}
                          >
                            Change
                          </button>
                        </div>
                        {selectedCustomer.phone && (
                          <p className="text-xs text-muted-foreground">
                            {selectedCustomer.phone}
                          </p>
                        )}
                        {selectedCustomer.email && (
                          <p className="text-xs text-muted-foreground">
                            {selectedCustomer.email}
                          </p>
                        )}
                      </div>
                      {sendResult?.error && (
                        <p className="text-xs text-red-600">
                          {sendResult.error}
                        </p>
                      )}
                      <Button
                        size="sm"
                        className="w-full"
                        onClick={handleSendToCustomer}
                        disabled={sending}
                      >
                        {sending ? (
                          <Loader2 className="mr-1.5 size-3 animate-spin" />
                        ) : (
                          <Send className="mr-1.5 size-3" />
                        )}
                        Send to {selectedCustomer.first_name}
                      </Button>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <Input
                        value={customerSearch}
                        onChange={(e) => setCustomerSearch(e.target.value)}
                        placeholder="Search customers..."
                        className="h-8 text-sm"
                      />
                      {customerSearch && (
                        <div className="max-h-[200px] overflow-y-auto rounded-md border">
                          {filteredCustomers.length > 0 ? (
                            filteredCustomers.map((c) => (
                              <button
                                key={c.id}
                                className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm transition-colors hover:bg-muted"
                                onClick={() => {
                                  setSelectedCustomer(c);
                                  setCustomerSearch("");
                                  setPreviewMode(true);
                                  setAutoFilled(true);
                                }}
                              >
                                <div className="min-w-0 flex-1">
                                  <p className="truncate font-medium">
                                    {c.first_name} {c.last_name}
                                  </p>
                                  <p className="truncate text-xs text-muted-foreground">
                                    {c.email || c.phone || "No contact info"}
                                  </p>
                                </div>
                              </button>
                            ))
                          ) : (
                            <p className="px-3 py-2 text-xs text-muted-foreground">
                              No matching customers
                            </p>
                          )}
                        </div>
                      )}
                      <p className="text-xs text-muted-foreground">
                        Select a customer to preview and send this agreement
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ─── Main list view ────────────────────────────────────────
  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Contracts</h1>
          <p className="text-sm text-muted-foreground">
            Manage your contract templates and send service agreements to
            customers for electronic signature.
          </p>
        </div>
        <Button onClick={openNew}>
          <Plus className="mr-1.5 size-4" /> New Template
        </Button>
      </div>

      {/* Your templates */}
      <section>
        <h2 className="mb-3 text-lg font-semibold">Your Templates</h2>
        {templates.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
              <FileText className="size-10 text-muted-foreground/40" />
              <div>
                <p className="font-medium">No templates yet</p>
                <p className="text-sm text-muted-foreground">
                  Create your own or start from a professional template below.
                </p>
              </div>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {templates.map((t) => (
              <Card
                key={t.id}
                className="group cursor-pointer transition-shadow hover:shadow-md"
                onClick={() => openEdit(t)}
              >
                <CardContent className="pt-6">
                  <div className="flex items-start justify-between">
                    <div className="flex items-start gap-3">
                      <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10">
                        <FileText className="size-5 text-primary" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">
                          {t.name}
                        </p>
                        <div className="mt-1 flex items-center gap-2">
                          {t.is_default && (
                            <Badge
                              variant="secondary"
                              className="text-[10px] bg-green-100 text-green-800"
                            >
                              Default
                            </Badge>
                          )}
                          <span className="text-xs text-muted-foreground">
                            {(t.variables || []).length} field
                            {(t.variables || []).length !== 1 ? "s" : ""}
                          </span>
                        </div>
                        <p className="mt-1.5 line-clamp-2 text-xs text-muted-foreground">
                          {t.body_template
                            .replace(/\{\{(\w+)\}\}/g, (_m, k) => varLabel(k))
                            .substring(0, 120)}
                          {t.body_template.length > 120 ? "..." : ""}
                        </p>
                      </div>
                    </div>
                    <div
                      className="flex gap-1 opacity-0 transition-opacity group-hover:opacity-100"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Button
                        size="sm"
                        variant="ghost"
                        className="size-8 p-0"
                        onClick={() => openEdit(t)}
                      >
                        <Pencil className="size-3.5" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="size-8 p-0 text-red-500 hover:text-red-700"
                        aria-label={`Delete template ${t.name}`}
                        onClick={() => setDeleteTarget(t)}
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* Starter templates */}
      <section>
        <div className="mb-4">
          <div className="flex items-center gap-2">
            <Sparkles className="size-5 text-amber-500" />
            <h2 className="text-lg font-semibold">Starter Templates</h2>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Professional, ready-to-use contracts. Preview any template, then
            customize it for your business.
          </p>
        </div>

        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search templates..."
              className="pl-9"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {CATEGORIES.map((cat) => (
              <Button
                key={cat}
                size="sm"
                variant={selectedCategory === cat ? "default" : "outline"}
                onClick={() => setSelectedCategory(cat)}
                className="text-xs"
              >
                {cat}
              </Button>
            ))}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredStarters.map((starter) => {
            const alreadyAdded = existingTemplateNames.has(
              starter.name.toLowerCase()
            );

            return (
              <Card
                key={starter.slug}
                className="group flex flex-col transition-shadow hover:shadow-md"
              >
                <CardContent className="flex flex-1 flex-col pt-6">
                  <div className="flex items-start gap-3">
                    <div className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-neutral-900 text-white">
                      {(() => {
                        const Icon = TEMPLATE_ICONS[starter.icon] || FileText;
                        return <Icon className="size-6" />;
                      })()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-medium leading-tight">
                          {starter.name}
                        </p>
                        <Badge
                          variant="secondary"
                          className="shrink-0 text-[10px]"
                        >
                          {starter.category}
                        </Badge>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                        {starter.description}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center gap-2 border-t pt-4">
                    <Button
                      size="sm"
                      variant="outline"
                      className="flex-1"
                      onClick={() => {
                        setPreviewStarter(starter);
                        setView("preview-starter");
                      }}
                    >
                      <Eye className="mr-1 size-3" /> Preview
                    </Button>
                    <Button
                      size="sm"
                      className="flex-1"
                      disabled={alreadyAdded}
                      onClick={() => useStarter(starter)}
                    >
                      {alreadyAdded ? (
                        <>
                          <Check className="mr-1 size-3" /> Added
                        </>
                      ) : (
                        <>
                          <Copy className="mr-1 size-3" /> Use Template
                        </>
                      )}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        {filteredStarters.length === 0 && (
          <Card>
            <CardContent className="flex flex-col items-center gap-2 py-8 text-center">
              <Search className="size-8 text-muted-foreground/40" />
              <p className="text-sm text-muted-foreground">
                No templates match your search.
              </p>
            </CardContent>
          </Card>
        )}
      </section>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete template?"
        description={<>This removes the contract template <span className="font-medium text-foreground">{deleteTarget?.name}</span>. This cannot be undone.</>}
        confirmLabel="Delete template"
        busyLabel="Deleting..."
        onConfirm={async () => {
          if (!deleteTarget) return;
          await deleteTemplate(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}
