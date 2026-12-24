import "server-only";
import fs from "fs";
import path from "path";

export type PrintDoc = {
  title: string;
  /** Full HTML document for the page body. */
  html: string;
  /** Page margins in inches; header and footer are drawn inside the top/bottom margins. */
  margin: { top: number; right: number; bottom: number; left: number };
  collegeName?: string;
};

export const PAGE = { width: "8.5in", height: "13in" };

const imageCache = new Map<string, string>();

export function image(name: string) {
  let uri = imageCache.get(name);
  if (!uri) {
    const file = fs.readFileSync(path.join(process.cwd(), "public", "forms", name));
    uri = `data:image/png;base64,${file.toString("base64")}`;
    imageCache.set(name, uri);
  }
  return uri;
}

export function esc(value: unknown) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function formatDate(d: Date | string | null | undefined) {
  if (!d) return "";
  return new Date(d).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
}

export const CHECK = `<span class="check">&#10003;</span>`;

const BASE_CSS = `
  * { box-sizing: border-box; }
  html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body { margin: 0; color: #000; font-size: 12pt; line-height: 1.15; }
  p { margin: 0; }
  table { border-collapse: collapse; width: 100%; }
  td, th { vertical-align: top; }
  .check { font-family: "Segoe UI Symbol", "DejaVu Sans", sans-serif; font-weight: bold; }
  .center { text-align: center; }
  .bold { font-weight: bold; }
  .avoid-break { break-inside: avoid; page-break-inside: avoid; }
  .page-break { break-before: page; page-break-before: always; }
  .fill { white-space: pre-wrap; word-break: break-word; }

  /* Underlined field: label followed by a line that stretches to the end of the row. */
  .field { display: flex; align-items: flex-end; gap: 4px; }
  .field .label { white-space: nowrap; }
  .field .line { flex: 1; min-width: 0; border-bottom: 1px solid #000; min-height: 1.2em; padding: 0 4px; white-space: nowrap; overflow: hidden; }

  /* Ruled writing lines with the answer typed on them; the rules are added by RULE_SCRIPT. */
  .ruled { position: relative; line-height: 22px; white-space: pre-wrap; word-break: break-word; padding: 0 2px; }
  .ruled .rule { position: absolute; left: 0; right: 0; height: 0; border-top: 1px solid #000; }

  .sigline { border-top: 1px solid #000; text-align: center; }
  .signame { text-align: center; min-height: 1.3em; font-weight: bold; text-transform: uppercase; }
`;

/*
 * Draws one rule per text line (at least --lines rules) under each .ruled block,
 * and shrinks text in single-line underlined fields until it fits on the line.
 */
const LAYOUT_SCRIPT = `
for (const el of document.querySelectorAll('.ruled')) {
  const h = parseFloat(getComputedStyle(el).lineHeight);
  const min = parseInt(getComputedStyle(el).getPropertyValue('--lines')) || 3;
  const n = Math.max(min, Math.round(el.scrollHeight / h));
  el.style.height = (n * h) + 'px';
  for (let i = 1; i <= n; i++) {
    const rule = document.createElement('div');
    rule.className = 'rule';
    rule.style.top = (i * h - 1) + 'px';
    el.appendChild(rule);
  }
}
for (const el of document.querySelectorAll('.field .line')) {
  let size = parseFloat(getComputedStyle(el).fontSize);
  while (el.scrollWidth > el.clientWidth && size > 8) {
    size -= 0.5;
    el.style.fontSize = size + 'px';
  }
}
`;

export function documentHtml(title: string, css: string, body: string) {
  return `<!doctype html>
<html><head><meta charset="utf-8"><title>${esc(title)}</title>
<style>${BASE_CSS}${css}</style></head>
<body>${body}<script>${LAYOUT_SCRIPT}</script></body></html>`;
}

/*
 * Header and footer are rendered by Chromium in the page margins on every page.
 * They run in an isolated document, so all styles and images must be inline.
 */
export function headerTemplate(collegeName = "INSTITUTE OF TECHNOLOGY") {
  return `
<div style="width:100%; height:1.3in; position:relative; font-family:Cambria,'Times New Roman',serif; -webkit-print-color-adjust:exact;">
  <img src="${image("pup-logo.png")}" style="position:absolute; left:0.45in; top:0.26in; width:0.92in; height:0.92in;" />
  <div style="position:absolute; left:1.52in; top:0.33in; color:#000; line-height:1.2;">
    <div style="font-size:8.5pt;">REPUBLIC OF THE PHILIPPINES</div>
    <div style="font-size:11.5pt; font-weight:bold; font-variant:small-caps; letter-spacing:0.2px;">Polytechnic University of the Philippines</div>
    <div style="font-size:8.5pt;">OFFICE OF THE VICE PRESIDENT FOR ACADEMIC AFFAIRS</div>
    <div style="font-size:12pt; font-weight:bold;">${esc(collegeName.toUpperCase())}</div>
  </div>
  <img src="${image("bagong-pilipinas.png")}" style="position:absolute; right:0.35in; top:0.16in; width:1.05in; height:1.05in;" />
  <div style="position:absolute; left:0.42in; right:0; top:1.27in; border-top:1px solid #bfbfbf;"></div>
</div>`;
}

export function footerTemplate() {
  return `
<div style="width:100%; height:1.1in; position:relative; -webkit-print-color-adjust:exact;">
  <div style="position:absolute; left:1in; top:0.16in; font-family:Arial,Helvetica,sans-serif; font-size:7pt; line-height:1.3; color:#000;">
    <div>PUP A. Mabini Campus, Anonas Street, Sta. Mesa, Manila 1016</div>
    <div>Trunk Line: 335-1787 or 335-1777</div>
    <div>Website: www.pup.edu.ph | Inquiries: https://bit.ly/PUPSINTA</div>
    <div style="font-family:'Times New Roman',serif; font-size:12.5pt; font-variant:small-caps; line-height:1.15; margin-top:3px;">A Leading Comprehensive<br/>Polytechnic University in Asia</div>
  </div>
  <img src="${image("footer-badges.png")}" style="position:absolute; left:4.25in; top:0.08in; width:3.75in;" />
</div>`;
}
