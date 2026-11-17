// Contract bodies are written as plain text: capitalised headings, "•"
// bullets, blank lines between paragraphs. This turns that text into HTML so
// it can be typeset. Every character of the text is kept; only the markup
// around it is added. A body that already contains HTML is left alone.

const HAS_HTML = /<\/?[a-z][^>]*>/i;
const RULE_LINE = /^[━─—_=*-]{5,}$/;
const BULLET = /^[•*-]\s+/;
const NUMBERED_HEADING = /^\d+\.\s/;

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// A short line with letters and no lowercase, e.g. "3. CUSTOMER RESPONSIBILITIES".
function isHeading(line: string): boolean {
  return (
    line.length <= 80 &&
    /[A-Z]/.test(line) &&
    !/[a-z]/.test(line) &&
    !line.includes("_") &&
    !line.endsWith(":")
  );
}

export function contractHasHtml(body: string): boolean {
  return HAS_HTML.test(body);
}

export function contractTextToHtml(body: string): string {
  const out: string[] = [];
  let titleUsed = false;

  for (const block of body.replace(/\r\n/g, "\n").split(/\n{2,}/)) {
    const lines = block.split("\n").map((l) => l.trim()).filter(Boolean);
    if (lines.length === 0) continue;

    if (isHeading(lines[0]) && !RULE_LINE.test(lines[0])) {
      const text = escapeHtml(lines.shift() as string);
      if (!titleUsed) out.push(`<h1>${text}</h1>`);
      else if (NUMBERED_HEADING.test(text)) out.push(`<h2>${text}</h2>`);
      else out.push(`<h3>${text}</h3>`);
      titleUsed = true;
    }

    let paragraph: string[] = [];
    let bullets: string[] = [];
    const flushParagraph = () => {
      if (paragraph.length) out.push(`<p>${paragraph.join("<br>")}</p>`);
      paragraph = [];
    };
    const flushBullets = () => {
      if (bullets.length) out.push(`<ul>${bullets.map((b) => `<li>${b}</li>`).join("")}</ul>`);
      bullets = [];
    };

    for (const line of lines) {
      if (RULE_LINE.test(line)) {
        flushParagraph();
        flushBullets();
        out.push("<hr>");
      } else if (BULLET.test(line)) {
        flushParagraph();
        bullets.push(escapeHtml(line.replace(BULLET, "")));
      } else {
        flushBullets();
        paragraph.push(escapeHtml(line));
      }
    }
    flushParagraph();
    flushBullets();
  }

  return out.join("\n");
}
