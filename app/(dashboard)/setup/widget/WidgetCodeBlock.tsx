"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Check, Copy, ExternalLink } from "lucide-react";
import { toast } from "sonner";

interface WidgetCodeBlockProps {
  companyId: string;
}

export function WidgetCodeBlock({ companyId }: WidgetCodeBlockProps) {
  const [copied, setCopied] = useState(false);

  const appUrl = typeof window !== "undefined"
    ? window.location.origin
    : "https://pestdesk.vercel.app";

  const snippet = `<script>
  var PESTDESK_COMPANY_ID = '${companyId}';
</script>
<script src="${appUrl}/embed.js"></script>`;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(snippet);
      setCopied(true);
      toast.success("Copied to clipboard");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Failed to copy — please select and copy manually");
    }
  }

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Embed Code</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="relative">
            <pre className="overflow-x-auto rounded-lg bg-muted p-4 text-sm leading-relaxed">
              <code>{snippet}</code>
            </pre>
            <Button
              variant="secondary"
              size="sm"
              className="pointer-coarse:h-11 pointer-coarse:px-3 absolute right-2 top-2"
              onClick={handleCopy}
            >
              {copied ? (
                <>
                  <Check className="mr-1 size-3.5" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="mr-1 size-3.5" />
                  Copy
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="flex items-start gap-2 text-sm text-muted-foreground">
        <ExternalLink className="mt-0.5 size-4 shrink-0" />
        <span className="min-w-0">
          Test your widget at{" "}
          <a
            href={`/widget/${companyId}`}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium break-all text-primary underline underline-offset-4 hover:text-primary/80"
          >
            /widget/{companyId}
          </a>
        </span>
      </div>
    </div>
  );
}
