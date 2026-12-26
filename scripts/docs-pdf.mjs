// Renders a Markdown document from docs/ to an A4 PDF: Markdown (GFM tables, $…$ maths) →
// HTML in the site's palette → headless Edge or Chrome. The front matter (title, subtitle, kind,
// version, date, author, for, cover) becomes the title page. SVG figures are inlined so they
// use the document's fonts, and their alt text becomes the caption.
//
//   node scripts/docs-pdf.mjs docs/whitepaper.md docs/MechLab-Whitepaper.pdf
//   (set DOCS_HTML=<file.html> to also keep the generated HTML)

import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { toJsxRuntime } from "hast-util-to-jsx-runtime";
import { Fragment, jsx, jsxs } from "react/jsx-runtime";
import { renderToStaticMarkup } from "react-dom/server";
import rehypeKatex from "rehype-katex";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import remarkParse from "remark-parse";
import remarkRehype from "remark-rehype";
import { unified } from "unified";

const [input, output] = process.argv.slice(2);
if (!input || !output) {
  console.error("Usage: node scripts/docs-pdf.mjs <doc.md> <out.pdf>");
  process.exit(1);
}
const docDir = dirname(resolve(input));
const fileUrl = (p) => pathToFileURL(resolve(docDir, p)).href;
const esc = (s = "") => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// ── Markdown → HTML ──────────────────────────────────────────────────────────
const src = readFileSync(input, "utf8").replace(/\r\n/g, "\n");
const fm = src.match(/^---\n([\s\S]*?)\n---\n/);
const meta = Object.fromEntries(
  (fm?.[1] ?? "").split("\n").flatMap((line) => {
    const m = line.match(/^(\w+):\s*(.*)$/);
    return m ? [[m[1], m[2]]] : [];
  }),
);

const processor = unified().use(remarkParse).use(remarkGfm).use(remarkMath).use(remarkRehype).use(rehypeKatex);
const hast = await processor.run(processor.parse(fm ? src.slice(fm[0].length) : src));
const body = renderToStaticMarkup(toJsxRuntime(hast, { Fragment, jsx, jsxs }))
  .replace(/<link rel="preload"[^>]*>/g, "") // React hoists these for images; they would break `.cover + h2`
  // Short tables stay on one page; long ones split between rows and repeat their header.
  .replace(/<table>(?=((?:(?!<\/table>)[\s\S])*)<\/table>)/g, (tag, inner) => (inner.replace(/<[^>]+>/g, "").length < 800 ? '<table class="keep">' : tag))
  .replace(/<p><img src="([^"]+\.svg)" alt="([^"]*)"\/><\/p>/g, (_, path, alt) => {
    const svg = readFileSync(resolve(docDir, path), "utf8").replace(/<\?xml[^>]*>/, "");
    const caption = alt.replace(/^(Figure \d+\.)/, "<strong>$1</strong>");
    return `<figure>${svg}<figcaption>${caption}</figcaption></figure>`;
  })
  .replace(/<h2>(\d+\.)\s*/g, '<h2><span class="num">$1</span> ');

// ── Page ─────────────────────────────────────────────────────────────────────
const running = [meta.title, meta.kind].filter(Boolean).join(" · ");
const cover = `
<section class="cover">
  <div class="cover-bar"><span>${esc(meta.author)}</span><span>${esc(meta.date)}</span></div>
  ${meta.cover ? `<img class="cover-art" src="${fileUrl(meta.cover)}" alt="">` : ""}
  <div class="cover-text">
    <p class="kind">${esc(meta.kind)}</p>
    <h1>${esc(meta.title)}</h1>
    <p class="subtitle">${esc(meta.subtitle)}</p>
  </div>
  <div class="cover-meta">
    ${meta.for ? `<p>Prepared for the ${esc(meta.for)}</p>` : ""}
    <p>Version ${esc(meta.version)} · ${esc(meta.date)} · ${esc(meta.author)}</p>
  </div>
</section>`;

// The site's fonts (Latin subsets, SIL Open Font Licence), kept in docs/fonts so printing works offline.
const font = (file) => new URL(`../docs/fonts/${file}`, import.meta.url).href;
const katexCss = pathToFileURL(resolve("node_modules/katex/dist/katex.min.css")).href;
const html = `<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<title>${esc(running)}</title>
<link rel="stylesheet" href="${katexCss}">
<style>
  @font-face { font-family: Geist; font-weight: 100 900; src: url("${font("Geist-latin.woff2")}") format("woff2"); }
  @font-face { font-family: "Geist Mono"; font-weight: 100 900; src: url("${font("GeistMono-latin.woff2")}") format("woff2"); }
  @font-face { font-family: Archivo; font-weight: 100 900; font-stretch: 62% 125%; src: url("${font("Archivo-latin.woff2")}") format("woff2"); }
  :root { --ink: #1a1410; --steel: #5f5852; --paper: #f7f4f1; --rule: #e9e4df; --tangerine: #ff8427; --tangerine-700: #c2500a; --fern: #4f7942; }
  @page {
    size: A4;
    margin: 20mm 19mm 22mm;
    @bottom-left { content: "${esc(running)}"; font: 7.5pt Geist, sans-serif; color: #5f5852; }
    @bottom-right { content: counter(page) " / " counter(pages); font: 7.5pt Geist, sans-serif; color: #5f5852; }
  }
  @page :first { margin: 0; @bottom-left { content: none; } @bottom-right { content: none; } }
  * { box-sizing: border-box; }
  html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body { margin: 0; background: #fff; color: var(--ink); font: 9.6pt/1.6 Geist, "Segoe UI", sans-serif; }

  .cover { height: 296mm; padding: 18mm 19mm 20mm; display: flex; flex-direction: column; break-after: page; position: relative; overflow: hidden; }
  .cover::before { content: ""; position: absolute; inset: 0 0 auto 0; height: 7mm; background: var(--tangerine); }
  .cover-bar { display: flex; justify-content: space-between; margin-top: 4mm; font-size: 9pt; font-weight: 600; letter-spacing: .04em; color: var(--steel); border-bottom: 1px solid var(--rule); padding-bottom: 3mm; }
  .cover-art { width: 112mm; margin: 12mm auto 8mm; display: block; }
  .cover-text { margin-top: auto; }
  .cover .kind { margin: 0; font: 700 10pt Archivo, sans-serif; letter-spacing: .16em; text-transform: uppercase; color: var(--tangerine-700); }
  .cover h1 { margin: 2mm 0 0; font: 800 54pt/1 Archivo, sans-serif; letter-spacing: -.02em; }
  .cover .subtitle { margin: 4mm 0 0; max-width: 140mm; font: 500 17pt/1.3 Archivo, sans-serif; color: var(--steel); }
  .cover-meta { margin-top: 14mm; padding-top: 4mm; border-top: 3px solid var(--fern); font-size: 9pt; color: var(--steel); }
  .cover-meta p { margin: 0 0 1mm; }

  h2, h3 { font-family: Archivo, sans-serif; break-after: avoid; }
  h2 { margin: 22pt 0 8pt; padding-top: 9pt; border-top: 1px solid var(--rule); font-size: 16pt; font-weight: 700; letter-spacing: -.01em; }
  .cover + h2 { margin-top: 0; padding-top: 0; border-top: 0; }
  h2 .num { color: var(--tangerine-700); }
  h3 { margin: 16pt 0 4pt; font-size: 11.5pt; font-weight: 600; }
  h3 + p:has(> em:only-child) { margin-top: 0; font-size: 8.5pt; color: var(--steel); }
  p { margin: 0 0 7pt; orphans: 3; widows: 3; }
  p:has(+ ul, + ol, + table) { break-after: avoid; }
  ul, ol { margin: 0 0 8pt; padding-left: 15pt; }
  li { margin-bottom: 3pt; }
  li::marker { color: var(--tangerine-700); }
  strong { font-weight: 600; }
  a { color: inherit; text-decoration: none; }
  code { font: 8.4pt "Geist Mono", Consolas, monospace; background: var(--paper); border-radius: 3px; padding: .5pt 2.5pt; }
  pre { background: var(--paper); border: 1px solid var(--rule); border-radius: 6px; padding: 7pt 9pt; white-space: pre-wrap; break-inside: avoid; }
  pre code { padding: 0; background: none; font-size: 8pt; }
  table { width: 100%; border-collapse: collapse; margin: 4pt 0 10pt; font-size: 8.4pt; line-height: 1.45; }
  thead { display: table-header-group; }
  th { text-align: left; font-weight: 600; background: var(--paper); border-bottom: 1.5px solid var(--ink); }
  th, td { padding: 4pt 6pt; vertical-align: top; }
  td { border-bottom: 1px solid var(--rule); }
  tr, table.keep { break-inside: avoid; }
  figure { margin: 10pt 0 12pt; break-inside: avoid; }
  figure svg { display: block; width: 100%; height: auto; border: 1px solid var(--rule); border-radius: 8px; }
  figcaption { margin-top: 5pt; font-size: 8.5pt; color: var(--steel); }
  .katex { font-size: 1.04em; }
</style>
</head>
<body>
${cover}
${body}
</body>
</html>`;

// ── Print ────────────────────────────────────────────────────────────────────
const browsers = [
  process.env.CHROME_PATH,
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
].filter(Boolean);
const browser = browsers.find((b) => existsSync(b));
if (!browser) {
  console.error("No Edge or Chrome found. Set CHROME_PATH to a Chromium-based browser.");
  process.exit(1);
}

const work = mkdtempSync(join(tmpdir(), "docs-pdf-"));
try {
  const page = join(work, "doc.html");
  writeFileSync(page, html);
  if (process.env.DOCS_HTML) writeFileSync(process.env.DOCS_HTML, html); // keep the HTML to tune styles in a browser
  execFileSync(browser, [
    "--headless=new",
    "--disable-gpu",
    "--no-pdf-header-footer",
    "--allow-file-access-from-files",
    `--user-data-dir=${join(work, "profile")}`,
    "--virtual-time-budget=20000",
    `--print-to-pdf=${resolve(output)}`,
    pathToFileURL(page).href,
  ], { stdio: "inherit" });
} finally {
  rmSync(work, { recursive: true, force: true });
}
console.log(`Wrote ${output}`);
