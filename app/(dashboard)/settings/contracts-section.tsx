"use client";

import { useState, useEffect } from "react";
import { Plus, Trash2, FileText, Loader2, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { TemplateEditor } from "@/components/contracts/template-editor";

interface Template {
  id: string;
  name: string;
  body_template: string;
  variables: string[];
  is_default: boolean;
  active: boolean;
}

export function ContractsSection() {
  const [templates, setTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(true);
  const [showEditor, setShowEditor] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState("");
  const [bodyTemplate, setBodyTemplate] = useState("");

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
    setShowEditor(true);
  }

  function openEdit(t: Template) {
    setEditingId(t.id);
    setName(t.name);
    setBodyTemplate(t.body_template);
    setShowEditor(true);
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
          setShowEditor(false);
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
          setShowEditor(false);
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

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-base">Contract Templates</CardTitle>
          <Dialog
            open={showEditor}
            onOpenChange={(o) => {
              setShowEditor(o);
              if (!o) setEditingId(null);
            }}
          >
            <DialogTrigger
              className="inline-flex items-center justify-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary/90"
              onClick={openNew}
            >
              <Plus className="size-4" /> New Template
            </DialogTrigger>
            <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>
                  {editingId ? "Edit Template" : "New Contract Template"}
                </DialogTitle>
              </DialogHeader>
              <TemplateEditor
                name={name}
                bodyTemplate={bodyTemplate}
                onNameChange={setName}
                onBodyChange={setBodyTemplate}
                onSave={saveTemplate}
                saving={saving}
              />
            </DialogContent>
          </Dialog>
        </div>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="size-5 animate-spin text-muted-foreground" />
          </div>
        ) : templates.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-8 text-center">
            <FileText className="size-8 text-muted-foreground/50" />
            <p className="text-sm text-muted-foreground">
              No contract templates yet. Create one to start sending service
              agreements.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {templates.map((t) => (
              <div
                key={t.id}
                className="flex items-center justify-between rounded-lg border p-3"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <FileText className="size-4 text-muted-foreground" />
                    <span className="truncate text-sm font-medium">
                      {t.name}
                    </span>
                    {t.is_default && (
                      <Badge
                        variant="secondary"
                        className="text-[10px] bg-green-100 text-green-800"
                      >
                        Default
                      </Badge>
                    )}
                  </div>
                  <div className="mt-0.5 flex gap-2 text-xs text-muted-foreground">
                    <span>
                      {(t.variables || []).length} variable
                      {(t.variables || []).length !== 1 ? "s" : ""}
                    </span>
                    <span>
                      {t.body_template.length > 0
                        ? `${Math.ceil(t.body_template.length / 500)} section(s)`
                        : "Empty"}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <Button
                    size="sm"
                    className="pointer-coarse:h-11 pointer-coarse:px-3"
                    variant="ghost"
                    onClick={() => openEdit(t)}
                  >
                    <Pencil className="size-4" />
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="pointer-coarse:h-11 pointer-coarse:px-3 text-red-500 hover:text-red-700"
                    onClick={() => deleteTemplate(t.id)}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
