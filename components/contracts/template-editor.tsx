"use client";

import { useState, useRef, useMemo } from "react";
import { SafeHtml } from "@/components/safe-html";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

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
    vars: [
      "company_name",
      "company_phone",
      "company_email",
      "company_address",
    ],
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

interface TemplateEditorProps {
  name: string;
  bodyTemplate: string;
  onNameChange: (name: string) => void;
  onBodyChange: (body: string) => void;
  onSave: () => void;
  saving: boolean;
}

export function TemplateEditor({
  name,
  bodyTemplate,
  onNameChange,
  onBodyChange,
  onSave,
  saving,
}: TemplateEditorProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [previewMode, setPreviewMode] = useState(false);

  function insertVariable(varName: string) {
    const ta = textareaRef.current;
    if (!ta) return;
    const start = ta.selectionStart;
    const end = ta.selectionEnd;
    const text = bodyTemplate;
    const insert = `{{${varName}}}`;
    const newText = text.substring(0, start) + insert + text.substring(end);
    onBodyChange(newText);
    setTimeout(() => {
      ta.focus();
      ta.setSelectionRange(start + insert.length, start + insert.length);
    }, 0);
  }

  function varLabel(name: string): string {
    return name
      .split("_")
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ");
  }

  const previewHtml = useMemo(() => {
    return bodyTemplate.replace(/\{\{(\w+)\}\}/g, (_match, key) => {
      const label = varLabel(key);
      return `<span style="border-bottom:2px solid #3b82f6;color:#3b82f6;padding:0 2px;font-weight:500">${label}</span>`;
    });
  }, [bodyTemplate]);

  return (
    <div className="space-y-4">
      <div>
        <Label>Template Name</Label>
        <Input
          value={name}
          onChange={(e) => onNameChange(e.target.value)}
          placeholder="General Pest Control Agreement"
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
              Edit
            </Button>
            <Button
              size="sm"
              variant={previewMode ? "default" : "outline"}
              onClick={() => setPreviewMode(true)}
            >
              Preview
            </Button>
          </div>
        </div>

        {!previewMode && (
          <div className="mb-2 flex flex-wrap gap-1">
            {VARIABLE_GROUPS.map((group) => (
              <div key={group.label} className="flex items-center gap-1">
                <span className="text-[10px] font-medium text-muted-foreground">
                  {group.label}:
                </span>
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
            ))}
          </div>
        )}

        {previewMode ? (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Document Preview</CardTitle>
            </CardHeader>
            <CardContent>
              <SafeHtml
                html={previewHtml}
                className="prose prose-sm max-w-none whitespace-pre-wrap"
              />
            </CardContent>
          </Card>
        ) : (
          <Textarea
            ref={textareaRef}
            value={bodyTemplate}
            onChange={(e) => onBodyChange(e.target.value)}
            rows={20}
            className="font-mono text-sm"
            placeholder={`SERVICE AGREEMENT

This Service Agreement ("Agreement") is entered into on {{today_date}} between {{company_name}} ("Company") and {{customer_name}} ("Customer").

SERVICE ADDRESS
{{customer_address}}

SERVICES
{{service_name}} — {{service_interval}} service at {{service_price}} per visit.

TERMS
This agreement begins on {{start_date}} and continues until cancelled by either party with 30 days written notice.

CANCELLATION
Customer may cancel this agreement at any time by contacting {{company_name}} at {{company_phone}}.

AUTHORIZATION
I, {{customer_name}}, authorize {{company_name}} to perform the services described above at the service address listed.`}
          />
        )}
      </div>

      <Button onClick={onSave} disabled={saving || !name.trim()}>
        {saving ? "Saving..." : "Save Template"}
      </Button>
    </div>
  );
}
