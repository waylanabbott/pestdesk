import DOMPurify from "dompurify";

export function sanitizeHtml(dirty: string): string {
  if (typeof window === "undefined") return dirty;
  return DOMPurify.sanitize(dirty, {
    ALLOWED_TAGS: [
      "p", "br", "strong", "em", "u", "b", "i", "ul", "ol", "li",
      "h1", "h2", "h3", "h4", "h5", "h6", "a", "span", "div",
      "table", "thead", "tbody", "tr", "th", "td", "hr", "blockquote",
    ],
    ALLOWED_ATTR: ["href", "target", "rel", "class", "style"],
  });
}
