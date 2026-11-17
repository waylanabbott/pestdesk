"use client";

import { SafeHtml } from "@/components/safe-html";
import { contractHasHtml, contractTextToHtml } from "@/lib/contract-format";
import { cn } from "@/lib/utils";

// A contract's text, typeset. Plain-text bodies are given headings, lists and
// paragraphs; a body written as HTML keeps its own markup and line breaks.
//
// `fill` runs on the typeset HTML, for previews that mark up {{variables}}.
// It must run after the text is typeset, or its markup would be mistaken for
// a body written in HTML.
export function ContractBody({
  body,
  fill,
  className,
}: {
  body: string;
  fill?: (html: string) => string;
  className?: string;
}) {
  const isHtml = contractHasHtml(body);
  const html = isHtml ? body : contractTextToHtml(body);

  // Typeset plain text is safe by construction (every character is escaped
  // and only our own tags are added), so it needs no sanitizer. That matters
  // on the signing page: the sanitizer has no DOM on the server and made the
  // page answer with a 500 before the browser recovered.
  if (!isHtml && !fill) {
    return (
      <div
        className={cn("prose max-w-none wrap-anywhere", className)}
        dangerouslySetInnerHTML={{ __html: html }}
      />
    );
  }

  return (
    <SafeHtml
      html={fill ? fill(html) : html}
      className={cn("prose max-w-none wrap-anywhere", isHtml && "whitespace-pre-wrap", className)}
    />
  );
}
