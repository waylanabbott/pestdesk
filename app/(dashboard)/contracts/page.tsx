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
  Code,
  Copy,
  Check,
  Search,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { STARTER_TEMPLATES, type StarterTemplate } from "@/lib/starter-contracts";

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

const SAMPLE_VARS: Record<string, string> = {
  customer_name: "John Smith",
  customer_first_name: "John",
  customer_last_name: "Smith",
  customer_address: "123 Main St, Las Vegas, NV 89101",
  customer_phone: "(702) 555-0123",
  customer_email: "john@example.com",
  company_name: "ABC Pest Control",
  company_phone: "(702) 555-0100",
  company_email: "info@abcpest.com",
  company_address: "456 Business Dr, Las Vegas, NV 89102",
  service_name: "General Pest Control",
  service_price: "$149",
  service_interval: "quarterly",
  start_date: new Date().toISOString().split("T")[0],
  end_date: "",
  today_date: new Date().toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  }),
};

interface Template {
  id: string;
  name: string;
  body_template: string;
  variables: string[];
  is_default: boolean;
  active: boolean;
}

type View = "list" | "edit" | "preview-starter";

const CATEGORIES = ["All", "Residential", "Commercial", "Specialty", "Seasonal"];

export default function ContractsPage() {
  const [templates, setTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [view, setView] = useState<View>("list");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [bodyTemplate, setBodyTemplate] = useState("");
  const [previewMode, setPreviewMode] = useState(false);
  const [previewStarter, setPreviewStarter] = useState<StarterTemplate | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    fetch("/api/contract-templates")
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) setTemplates(data);
      })
      .finally(() => setLoading(false));
  }, []);

  function openNew() {
    setEditingId(null);
    setName("");
    setBodyTemplate("");
    setPreviewMode(false);
    setView("edit");
  }

  function openEdit(t: Template) {
    setEditingId(t.id);
    setName(t.name);
    setBodyTemplate(t.body_template);
    setPreviewMode(false);
    setView("edit");
  }

  function useStarter(starter: StarterTemplate) {
    setEditingId(null);
    setName(starter.name);
    setBodyTemplate(starter.body);
    setPreviewMode(false);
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
          setView("list");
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
          setView("list");
        }
      }
    } finally {
      setSaving(false);
    }
  }

  async function deleteTemplate(id: string) {
    const res = await fetch(`/api/contract-templates/${id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setTemplates((prev) => prev.filter((t) => t.id !== id));
    }
  }

  const previewHtml = useMemo(() => {
    return bodyTemplate.replace(/\{\{(\w+)\}\}/g, (match, key) => {
      const val = SAMPLE_VARS[key];
      return val
        ? `<span style="color:#16a34a;font-weight:600">${val}</span>`
        : `<span style="color:#ef4444">${match}</span>`;
    });
  }, [bodyTemplate]);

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
    const starterPreviewHtml = previewStarter.body.replace(
      /\{\{(\w+)\}\}/g,
      (match, key) => {
        const val = SAMPLE_VARS[key];
        return val
          ? `<span style="color:#16a34a;font-weight:600">${val}</span>`
          : `<span style="color:#ef4444">${match}</span>`;
      }
    );

    return (
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setPreviewStarter(null);
              setView("list");
            }}
          >
            <ArrowLeft className="mr-1 size-4" /> Back
          </Button>
          <div className="flex-1">
            <h1 className="text-2xl font-bold">{previewStarter.name}</h1>
            <p className="text-sm text-muted-foreground">
              {previewStarter.description}
            </p>
          </div>
          <Badge variant="secondary">{previewStarter.category}</Badge>
        </div>

        <div className="grid gap-6 lg:grid-cols-[1fr,300px]">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm">Contract Preview</CardTitle>
                <span className="text-xs text-muted-foreground">
                  Sample data shown in{" "}
                  <span className="font-medium text-green-600">green</span>
                </span>
              </div>
            </CardHeader>
            <CardContent>
              <div
                className="prose prose-sm max-w-none whitespace-pre-wrap text-sm leading-relaxed"
                dangerouslySetInnerHTML={{ __html: starterPreviewHtml }}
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
                  <span className="text-muted-foreground">Variables Used</span>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {Array.from(
                      previewStarter.body.matchAll(/\{\{(\w+)\}\}/g)
                    )
                      .map((m) => m[1])
                      .filter((v, i, arr) => arr.indexOf(v) === i)
                      .map((v) => (
                        <Badge
                          key={v}
                          variant="secondary"
                          className="text-[10px]"
                        >
                          {v}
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

            <Button className="w-full" onClick={() => useStarter(previewStarter)}>
              <Copy className="mr-2 size-4" />
              Use This Template
            </Button>
            <p className="text-center text-xs text-muted-foreground">
              Creates an editable copy you can customize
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
            onClick={() => setView("list")}
          >
            <ArrowLeft className="mr-1 size-4" /> Back
          </Button>
          <h1 className="text-2xl font-bold">
            {editingId ? "Edit Template" : "New Contract Template"}
          </h1>
        </div>

        <div className="grid gap-6 lg:grid-cols-[1fr,300px]">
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
                    <Code className="mr-1 size-3" /> Edit
                  </Button>
                  <Button
                    size="sm"
                    variant={previewMode ? "default" : "outline"}
                    onClick={() => setPreviewMode(true)}
                  >
                    <Eye className="mr-1 size-3" /> Preview
                  </Button>
                </div>
              </div>

              {previewMode ? (
                <Card>
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-sm">
                        Preview with sample data
                      </CardTitle>
                      <span className="text-xs text-muted-foreground">
                        Variables shown in{" "}
                        <span className="font-medium text-green-600">
                          green
                        </span>
                      </span>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div
                      className="prose prose-sm max-w-none whitespace-pre-wrap text-sm leading-relaxed"
                      dangerouslySetInnerHTML={{ __html: previewHtml }}
                    />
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

            <div className="flex gap-2">
              <Button
                onClick={saveTemplate}
                disabled={saving || !name.trim()}
              >
                {saving ? (
                  <Loader2 className="mr-1.5 size-4 animate-spin" />
                ) : null}
                {saving
                  ? "Saving..."
                  : editingId
                    ? "Save Changes"
                    : "Create Template"}
              </Button>
              <Button variant="outline" onClick={() => setView("list")}>
                Cancel
              </Button>
            </div>
          </div>

          {!previewMode && (
            <div className="space-y-4">
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm">Insert Variables</CardTitle>
                  <p className="text-xs text-muted-foreground">
                    Click to insert at cursor position. Variables are
                    auto-filled when you send an agreement to a customer.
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
                            className="cursor-pointer text-[10px] hover:bg-primary/10"
                            onClick={() => insertVariable(v)}
                          >
                            {v}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm">Tips</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-xs text-muted-foreground">
                  <p>
                    Use {"{{variable_name}}"} syntax to insert dynamic fields
                    that get filled in automatically for each customer.
                  </p>
                  <p>
                    Preview mode shows how the contract will look with sample
                    data filled in.
                  </p>
                  <p>
                    Customers receive a link to review and sign the agreement
                    electronically.
                  </p>
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ─── Main list view ────────────────────────────────────────
  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Contracts</h1>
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
                            {(t.variables || []).length} variable
                            {(t.variables || []).length !== 1 ? "s" : ""}
                          </span>
                        </div>
                        <p className="mt-1.5 line-clamp-2 text-xs text-muted-foreground">
                          {t.body_template.substring(0, 120)}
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
                        onClick={() => deleteTemplate(t.id)}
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
          <div className="flex gap-1.5">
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
                    <div className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-muted text-2xl">
                      {starter.icon}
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
    </div>
  );
}
