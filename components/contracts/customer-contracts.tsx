"use client";

import { useState, useEffect } from "react";
import {
  FileText,
  Send,
  Loader2,
  CheckCircle2,
  Clock,
  Plus,
  ExternalLink,
} from "lucide-react";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface Agreement {
  id: string;
  title: string;
  status: string;
  signed_at: string | null;
  signed_by_name: string | null;
  sent_at: string | null;
  signing_token: string;
  created_at: string;
  template: { name: string } | { name: string }[] | null;
}

interface Template {
  id: string;
  name: string;
}

function statusBadge(status: string) {
  switch (status) {
    case "signed":
      return "bg-green-100 text-green-800";
    case "sent":
      return "bg-blue-100 text-blue-800";
    case "draft":
      return "bg-gray-100 text-gray-800";
    case "expired":
      return "bg-red-100 text-red-800";
    case "cancelled":
      return "bg-red-100 text-red-800";
    default:
      return "bg-gray-100 text-gray-800";
  }
}

export function CustomerContracts({ customerId }: { customerId: string }) {
  const [agreements, setAgreements] = useState<Agreement[]>([]);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [sending, setSending] = useState<string | null>(null);
  const [selectedTemplate, setSelectedTemplate] = useState("");
  const [title, setTitle] = useState("");
  const [startDate, setStartDate] = useState("");

  useEffect(() => {
    Promise.all([
      fetch(`/api/service-agreements?customer_id=${customerId}`).then((r) =>
        r.json()
      ),
      fetch("/api/contract-templates").then((r) => r.json()),
    ])
      .then(([agr, tmpl]) => {
        if (Array.isArray(agr)) setAgreements(agr);
        if (Array.isArray(tmpl)) setTemplates(tmpl);
      })
      .finally(() => setLoading(false));
  }, [customerId]);

  async function createAgreement() {
    if (!selectedTemplate) return;
    setCreating(true);
    try {
      const res = await fetch("/api/service-agreements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customer_id: customerId,
          template_id: selectedTemplate,
          title: title || undefined,
          start_date: startDate || undefined,
        }),
      });
      if (res.ok) {
        const agreement = await res.json();
        setAgreements((prev) => [agreement, ...prev]);
        setShowCreate(false);
        setSelectedTemplate("");
        setTitle("");
        setStartDate("");
      }
    } finally {
      setCreating(false);
    }
  }

  async function sendAgreement(id: string) {
    setSending(id);
    try {
      const res = await fetch(`/api/service-agreements/${id}/send`, {
        method: "POST",
      });
      if (res.ok) {
        setAgreements((prev) =>
          prev.map((a) =>
            a.id === id
              ? { ...a, status: "sent", sent_at: new Date().toISOString() }
              : a
          )
        );
      }
    } finally {
      setSending(null);
    }
  }

  function getTemplateName(a: Agreement): string {
    if (!a.template) return "";
    const t = Array.isArray(a.template) ? a.template[0] : a.template;
    return t?.name ?? "";
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="size-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-medium">Service Agreements</h3>
        <Dialog open={showCreate} onOpenChange={setShowCreate}>
          <DialogTrigger className="inline-flex items-center justify-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 pointer-coarse:min-h-11">
            <Plus className="size-4" /> New Agreement
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create Service Agreement</DialogTitle>
            </DialogHeader>
            <div className="space-y-3">
              <div>
                <Label>Template</Label>
                <Select
                  value={selectedTemplate}
                  onValueChange={(v) => v && setSelectedTemplate(v)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Choose a template" />
                  </SelectTrigger>
                  <SelectContent>
                    {templates.map((t) => (
                      <SelectItem key={t.id} value={t.id}>
                        {t.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {templates.length === 0 && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    No templates yet.{" "}
                    <a href="/contracts" className="text-primary underline">
                      Create one in Contracts
                    </a>{" "}
                    first.
                  </p>
                )}
              </div>
              <div>
                <Label>Title (optional)</Label>
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Leave blank to use template name"
                />
              </div>
              <div>
                <Label>Start Date</Label>
                <Input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </div>
              <Button
                onClick={createAgreement}
                disabled={creating || !selectedTemplate}
                className="w-full"
              >
                {creating ? (
                  <Loader2 className="mr-1.5 size-4 animate-spin" />
                ) : null}
                Create Agreement
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {agreements.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 py-8 text-center">
            <FileText className="size-8 text-muted-foreground/50" />
            <p className="text-sm text-muted-foreground">
              No agreements yet for this customer.
            </p>
          </CardContent>
        </Card>
      ) : (
        agreements.map((a) => (
          <Card key={a.id}>
            <CardContent className="pt-6">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-medium">
                      {a.title}
                    </span>
                    <Badge
                      variant="secondary"
                      className={`text-[10px] ${statusBadge(a.status)}`}
                    >
                      {a.status}
                    </Badge>
                  </div>
                  <div className="mt-1 flex flex-wrap gap-3 text-xs text-muted-foreground">
                    {getTemplateName(a) && (
                      <span>Template: {getTemplateName(a)}</span>
                    )}
                    <span>
                      Created{" "}
                      {new Date(a.created_at).toLocaleDateString()}
                    </span>
                    {a.sent_at && (
                      <span className="flex items-center gap-1">
                        <Send className="size-3" />
                        Sent {new Date(a.sent_at).toLocaleDateString()}
                      </span>
                    )}
                    {a.signed_at && (
                      <span className="flex items-center gap-1 text-green-600">
                        <CheckCircle2 className="size-3" />
                        Signed by {a.signed_by_name} on{" "}
                        {new Date(a.signed_at).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  {a.status === "draft" && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => sendAgreement(a.id)}
                      disabled={sending === a.id}
                    >
                      {sending === a.id ? (
                        <Loader2 className="mr-1 size-3 animate-spin" />
                      ) : (
                        <Send className="mr-1 size-3" />
                      )}
                      Send
                    </Button>
                  )}
                  {a.status === "sent" && (
                    <Badge
                      variant="secondary"
                      className="text-[10px] bg-blue-50 text-blue-700"
                    >
                      <Clock className="mr-1 size-3" /> Awaiting signature
                    </Badge>
                  )}
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      window.open(`/sign/${a.signing_token}`, "_blank")
                    }
                  >
                    <ExternalLink className="size-4" />
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        ))
      )}
    </div>
  );
}
