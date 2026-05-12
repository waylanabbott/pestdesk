"use client";

import { useState, useRef, useMemo } from "react";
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

  const previewHtml = useMemo(() => {
    const sampleVars: Record<string, string> = {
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
    return bodyTemplate.replace(/\{\{(\w+)\}\}/g, (match, key) => {
      const val = sampleVars[key];
      return val
        ? `<span style="color:#16a34a;font-weight:600">${val}</span>`
        : `<span style="color:#ef4444">${match}</span>`;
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
              <CardTitle className="text-sm">Preview (sample data)</CardTitle>
            </CardHeader>
            <CardContent>
              <div
                className="prose prose-sm max-w-none whitespace-pre-wrap"
                dangerouslySetInnerHTML={{ __html: previewHtml }}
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
